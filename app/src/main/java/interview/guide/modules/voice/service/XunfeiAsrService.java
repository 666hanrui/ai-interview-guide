package interview.guide.modules.voice.service;

import interview.guide.modules.voice.config.XunfeiConfig;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;

/**
 * 讯飞语音识别服务
 * 将音频数据转换为文本
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class XunfeiAsrService {

    private final XunfeiConfig xunfeiConfig;

    /**
     * 将音频数据识别为文本
     *
     * @param audioData 音频数据 (PCM格式, 16kHz, 16bit, 单声道)
     * @return 识别出的文本
     */
    public String recognize(byte[] audioData) {
        try {
            // 构建鉴权URL
            String authUrl = buildAuthUrl();
            
            // 将音频转为Base64
            String audioBase64 = Base64.getEncoder().encodeToString(audioData);
            
            // 构建请求体 - 使用讯飞语音听写HTTP接口格式
            String requestBody = """
                {
                    "header": {
                        "app_id": "%s",
                        "status": 3
                    },
                    "parameter": {
                        "iat": {
                            "domain": "slm",
                            "language": "zh_cn",
                            "accent": "mandarin",
                            "eos": 6000,
                            "vinfo": 1,
                            "dwa": "wpgs",
                            "result": {
                                "encoding": "utf8",
                                "compress": "raw",
                                "format": "json"
                            }
                        }
                    },
                    "payload": {
                        "audio": {
                            "encoding": "raw",
                            "sample_rate": 16000,
                            "channels": 1,
                            "bit_depth": 16,
                            "status": 3,
                            "audio": "%s"
                        }
                    }
                }
                """.formatted(xunfeiConfig.getAppId(), audioBase64);
            
            // 发送HTTP请求
            URL url = new URL(authUrl);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setDoOutput(true);
            conn.setConnectTimeout(30000);
            conn.setReadTimeout(30000);
            
            // 发送请求体
            conn.getOutputStream().write(requestBody.getBytes(StandardCharsets.UTF_8));
            
            int responseCode = conn.getResponseCode();
            String response;
            if (responseCode == 200) {
                response = new String(conn.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            } else {
                response = new String(conn.getErrorStream().readAllBytes(), StandardCharsets.UTF_8);
                log.error("ASR识别失败: {}", response);
                throw new RuntimeException("语音识别失败: " + response);
            }
            
            log.debug("ASR响应: {}", response);
            return parseResponse(response);
            
        } catch (Exception e) {
            log.error("ASR识别异常", e);
            throw new RuntimeException("语音识别异常: " + e.getMessage(), e);
        }
    }

    /**
     * 构建带鉴权的URL
     */
    private String buildAuthUrl() throws Exception {
        String baseUrl = xunfeiConfig.getAsrUrl();
        URL url = new URL(baseUrl);
        
        // 获取RFC1123格式的时间
        SimpleDateFormat sdf = new SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss z", Locale.US);
        sdf.setTimeZone(TimeZone.getTimeZone("GMT"));
        String date = sdf.format(new Date());
        
        // 构建签名原始字符串
        String host = url.getHost();
        String path = url.getPath();
        String signatureOrigin = "host: " + host + "\n" +
                                 "date: " + date + "\n" +
                                 "POST " + path + " HTTP/1.1";
        
        // 使用HMAC-SHA256签名
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(xunfeiConfig.getAccessKeySecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] signatureBytes = mac.doFinal(signatureOrigin.getBytes(StandardCharsets.UTF_8));
        String signature = Base64.getEncoder().encodeToString(signatureBytes);
        
        // 构建authorization
        String authorizationOrigin = "api_key=\"" + xunfeiConfig.getAccessKeyId() + "\", " +
                                     "algorithm=\"hmac-sha256\", " +
                                     "headers=\"host date request-line\", " +
                                     "signature=\"" + signature + "\"";
        String authorization = Base64.getEncoder().encodeToString(authorizationOrigin.getBytes(StandardCharsets.UTF_8));
        
        // 拼接最终URL
        String encodedAuth = java.net.URLEncoder.encode(authorization, StandardCharsets.UTF_8);
        String encodedHost = java.net.URLEncoder.encode(host, StandardCharsets.UTF_8);
        String encodedDate = java.net.URLEncoder.encode(date, StandardCharsets.UTF_8);
        
        return baseUrl + "?authorization=" + encodedAuth +
               "&host=" + encodedHost +
               "&date=" + encodedDate;
    }

    /**
     * 解析响应，提取识别文本
     */
    private String parseResponse(String response) {
        try {
            JsonObject json = JsonParser.parseString(response).getAsJsonObject();
            
            // 检查响应码
            if (json.has("header")) {
                JsonObject header = json.getAsJsonObject("header");
                int code = header.get("code").getAsInt();
                if (code != 0) {
                    String message = header.has("message") ? header.get("message").getAsString() : "未知错误";
                    log.error("ASR响应错误: code={}, message={}", code, message);
                    return "";
                }
            }
            
            // 提取识别结果
            if (json.has("payload") && json.getAsJsonObject("payload").has("result")) {
                JsonObject result = json.getAsJsonObject("payload").getAsJsonObject("result");
                if (result.has("text")) {
                    String textBase64 = result.get("text").getAsString();
                    // 解码Base64
                    byte[] decodedBytes = Base64.getDecoder().decode(textBase64);
                    String decodedJson = new String(decodedBytes, StandardCharsets.UTF_8);
                    
                    // 解析解码后的JSON，提取ws中的cw文本
                    return extractTextFromResult(decodedJson);
                }
            }
            
            return "";
        } catch (Exception e) {
            log.error("解析ASR响应失败", e);
            return "";
        }
    }

    /**
     * 从识别结果JSON中提取文本
     */
    private String extractTextFromResult(String json) {
        StringBuilder result = new StringBuilder();
        try {
            JsonObject root = JsonParser.parseString(json).getAsJsonObject();
            if (root.has("ws")) {
                var wsArray = root.getAsJsonArray("ws");
                for (var ws : wsArray) {
                    var wsObj = ws.getAsJsonObject();
                    if (wsObj.has("cw")) {
                        var cwArray = wsObj.getAsJsonArray("cw");
                        for (var cw : cwArray) {
                            var cwObj = cw.getAsJsonObject();
                            if (cwObj.has("w")) {
                                result.append(cwObj.get("w").getAsString());
                            }
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.error("提取文本失败", e);
        }
        return result.toString();
    }
}
