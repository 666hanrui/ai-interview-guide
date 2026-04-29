package interview.guide.modules.voice.service;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import interview.guide.modules.voice.config.XunfeiConfig;
import lombok.extern.slf4j.Slf4j;
import org.java_websocket.client.WebSocketClient;
import org.java_websocket.handshake.ServerHandshake;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;

/**
 * 讯飞实时语音转写大模型服务
 * 使用WebSocket接口实现实时语音识别
 * 接口地址: wss://office-api-ast-dx.iflyaisol.com/ast/communicate/v1
 */
@Slf4j
@Service
public class XunfeiRealtimeAsrService {

    private static final String RTASR_URL = "wss://office-api-ast-dx.iflyaisol.com/ast/communicate/v1";

    private final XunfeiConfig xunfeiConfig;

    // 存储活跃的WebSocket连接
    private final Map<String, WebSocketClient> activeConnections = new ConcurrentHashMap<>();
    // 存储sessionId
    private final Map<String, String> sessionIds = new ConcurrentHashMap<>();

    public XunfeiRealtimeAsrService(XunfeiConfig xunfeiConfig) {
        this.xunfeiConfig = xunfeiConfig;
    }

    /**
     * 创建实时语音转写会话
     */
    public CompletableFuture<Void> createSession(
            String sessionId,
            Consumer<RealtimeAsrResult> onResult,
            Consumer<Exception> onError,
            Runnable onComplete) {

        CompletableFuture<Void> future = new CompletableFuture<>();

        try {
            String authUrl = buildAuthUrl();
            log.info("创建讯飞实时语音转写会话: sessionId={}, url={}", sessionId, authUrl);

            WebSocketClient client = new WebSocketClient(new URI(authUrl)) {
                @Override
                public void onOpen(ServerHandshake handshake) {
                    log.info("讯飞WebSocket连接已建立: sessionId={}", sessionId);
                    future.complete(null);
                }

                @Override
                public void onMessage(String message) {
                    handleAsrMessage(sessionId, message, onResult, onError, onComplete);
                }

                @Override
                public void onClose(int code, String reason, boolean remote) {
                    log.info("讯飞WebSocket连接关闭: sessionId={}, code={}, reason={}", sessionId, code, reason);
                    cleanup(sessionId);
                    onComplete.run();
                }

                @Override
                public void onError(Exception ex) {
                    log.error("讯飞WebSocket错误: sessionId={}", sessionId, ex);
                    cleanup(sessionId);
                    onError.accept(ex);
                    future.completeExceptionally(ex);
                }
            };

            client.connectBlocking(10, java.util.concurrent.TimeUnit.SECONDS);

            if (!client.isOpen()) {
                throw new RuntimeException("讯飞WebSocket连接失败");
            }

            activeConnections.put(sessionId, client);

        } catch (Exception e) {
            log.error("创建讯飞实时语音转写会话失败: sessionId={}", sessionId, e);
            future.completeExceptionally(e);
            onError.accept(e);
        }

        return future;
    }

    /**
     * 发送音频数据
     * 建议每40ms发送1280字节
     */
    public void sendAudio(String sessionId, byte[] audioData) {
        WebSocketClient client = activeConnections.get(sessionId);
        if (client != null && client.isOpen()) {
            client.send(audioData);
        } else {
            log.warn("讯飞WebSocket连接不存在或已关闭: sessionId={}", sessionId);
        }
    }

    /**
     * 结束音频发送
     */
    public void endAudio(String sessionId) {
        WebSocketClient client = activeConnections.get(sessionId);
        if (client != null && client.isOpen()) {
            // 发送结束标志
            String xfyunSessionId = sessionIds.getOrDefault(sessionId, UUID.randomUUID().toString());
            JsonObject endFrame = new JsonObject();
            endFrame.addProperty("end", true);
            endFrame.addProperty("sessionId", xfyunSessionId);

            client.send(endFrame.toString());
            log.info("发送音频结束标志: sessionId={}, xfyunSessionId={}", sessionId, xfyunSessionId);
        }
    }

    /**
     * 关闭会话
     */
    public void closeSession(String sessionId) {
        WebSocketClient client = activeConnections.get(sessionId);
        if (client != null) {
            try {
                if (client.isOpen()) {
                    endAudio(sessionId);
                    client.close();
                }
            } catch (Exception e) {
                log.error("关闭讯飞WebSocket连接失败: sessionId={}", sessionId, e);
            }
        }
        cleanup(sessionId);
    }

    /**
     * 清理会话资源
     */
    private void cleanup(String sessionId) {
        activeConnections.remove(sessionId);
        sessionIds.remove(sessionId);
    }

    /**
     * 检查会话是否活跃
     */
    public boolean isSessionActive(String sessionId) {
        WebSocketClient client = activeConnections.get(sessionId);
        return client != null && client.isOpen();
    }

    /**
     * 生成鉴权URL
     * 使用HmacSHA1签名算法
     */
    private String buildAuthUrl() throws Exception {
        String appId = xunfeiConfig.getAppId();
        String accessKeyId = xunfeiConfig.getAccessKeyId();
        String accessKeySecret = xunfeiConfig.getAccessKeySecret();
        String uuid = UUID.randomUUID().toString().replace("-", "");

        // 生成UTC时间 (格式: 2025-09-04T15:38:07+0800)
        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssZ");
        sdf.setTimeZone(TimeZone.getTimeZone("Asia/Shanghai"));
        String utc = sdf.format(new Date());

        // 构建请求参数
        Map<String, String> params = new TreeMap<>();
        params.put("accessKeyId", accessKeyId);
        params.put("appId", appId);
        params.put("audio_encode", "pcm_s16le");
        params.put("lang", "autodialect");
        params.put("samplerate", "16000");
        params.put("utc", utc);
        params.put("uuid", uuid);

        // 构建baseString
        StringBuilder baseStringBuilder = new StringBuilder();
        for (Map.Entry<String, String> entry : params.entrySet()) {
            String encodedKey = URLEncoder.encode(entry.getKey(), StandardCharsets.UTF_8);
            String encodedValue = URLEncoder.encode(entry.getValue(), StandardCharsets.UTF_8);
            baseStringBuilder.append(encodedKey).append("=").append(encodedValue).append("&");
        }
        // 移除最后一个"&"
        String baseString = baseStringBuilder.substring(0, baseStringBuilder.length() - 1);

        log.info("签名baseString: {}", baseString);

        // 使用HmacSHA1签名
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(accessKeySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
        byte[] signatureBytes = mac.doFinal(baseString.getBytes(StandardCharsets.UTF_8));
        String signature = Base64.getEncoder().encodeToString(signatureBytes);

        log.info("生成签名: {}", signature);

        // 构建完整URL
        String url = RTASR_URL + "?" + baseString + "&signature=" + URLEncoder.encode(signature, StandardCharsets.UTF_8);

        log.info("生成讯飞鉴权URL: appId={}, accessKeyId={}", appId, accessKeyId);
        return url;
    }

    /**
     * 处理讯飞返回的识别结果
     */
    private void handleAsrMessage(
            String sessionId,
            String message,
            Consumer<RealtimeAsrResult> onResult,
            Consumer<Exception> onError,
            Runnable onComplete) {

        try {
            // 检查是否是JSON消息
            if (!message.trim().startsWith("{")) {
                log.debug("收到非JSON消息: sessionId={}, message={}", sessionId, message.substring(0, Math.min(100, message.length())));
                return;
            }

            JsonObject json = JsonParser.parseString(message).getAsJsonObject();
            log.debug("讯飞ASR收到消息: sessionId={}, message={}", sessionId, message.substring(0, Math.min(200, message.length())));

            String msgType = json.has("msg_type") ? json.get("msg_type").getAsString() : "";
            String resType = json.has("res_type") ? json.get("res_type").getAsString() : "";

            // 处理握手响应
            if ("result".equals(msgType) && "ast".equals(resType)) {
                // 握手成功，获取sessionId
                if (json.has("sid")) {
                    String xfyunSessionId = json.get("sid").getAsString();
                    sessionIds.put(sessionId, xfyunSessionId);
                    log.info("讯飞握手成功: sessionId={}, xfyunSessionId={}", sessionId, xfyunSessionId);
                }
                return;
            }

            // 处理转写结果
            if ("result".equals(msgType) && "asr".equals(resType)) {
                if (json.has("data")) {
                    JsonObject data = json.getAsJsonObject("data");

                    // 检查是否是最后一帧
                    boolean isFinal = data.has("ls") && data.get("ls").getAsBoolean();

                    // 解析转写结果
                    StringBuilder text = new StringBuilder();
                    if (data.has("cn")) {
                        JsonObject cn = data.getAsJsonObject("cn");
                        if (cn.has("st")) {
                            JsonObject st = cn.getAsJsonObject("st");
                            if (st.has("rt")) {
                                JsonArray rt = st.getAsJsonArray("rt");
                                for (int i = 0; i < rt.size(); i++) {
                                    JsonObject rtItem = rt.get(i).getAsJsonObject();
                                    if (rtItem.has("ws")) {
                                        JsonArray ws = rtItem.getAsJsonArray("ws");
                                        for (int j = 0; j < ws.size(); j++) {
                                            JsonObject word = ws.get(j).getAsJsonObject();
                                            if (word.has("cw")) {
                                                JsonArray cw = word.getAsJsonArray("cw");
                                                for (int k = 0; k < cw.size(); k++) {
                                                    JsonObject cwItem = cw.get(k).getAsJsonObject();
                                                    if (cwItem.has("w")) {
                                                        text.append(cwItem.get("w").getAsString());
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            // 判断是否是最终结果 (type=0表示确定性结果)
                            boolean isDefinite = st.has("type") && "0".equals(st.get("type").getAsString());

                            // 只发送确定性结果，不发送中间结果，避免重复
                            if (text.length() > 0 && (isDefinite || isFinal)) {
                                RealtimeAsrResult asrResult = new RealtimeAsrResult(
                                        text.toString(),
                                        true,
                                        0
                                );

                                log.info("讯飞ASR结果: sessionId={}, text={}, isFinal={}", sessionId, text, isFinal);
                                onResult.accept(asrResult);
                            }
                        }
                    }

                    // 如果是最后一帧，通知完成
                    if (isFinal) {
                        log.info("讯飞ASR转写完成: sessionId={}", sessionId);
                        onComplete.run();
                    }
                }
                return;
            }

            // 处理错误
            if ("result".equals(msgType) && "frc".equals(resType)) {
                String errorDesc = "未知错误";
                if (json.has("data")) {
                    JsonObject data = json.getAsJsonObject("data");
                    if (data.has("desc")) {
                        errorDesc = data.get("desc").getAsString();
                    }
                }
                log.error("讯飞ASR错误: sessionId={}, error={}", sessionId, errorDesc);
                onError.accept(new RuntimeException("讯飞ASR错误: " + errorDesc));
                return;
            }

            // 处理其他错误码
            if (json.has("code")) {
                String code = json.get("code").getAsString();
                if (!"0".equals(code)) {
                    String desc = json.has("desc") ? json.get("desc").getAsString() : "未知错误";
                    log.error("讯飞ASR错误: code={}, desc={}", code, desc);
                    onError.accept(new RuntimeException("讯飞ASR错误: " + desc));
                }
            }

        } catch (Exception e) {
            log.error("解析讯飞ASR结果失败: sessionId={}, message={}", sessionId, message, e);
            onError.accept(e);
        }
    }

    /**
     * 实时语音识别结果
     */
    public static class RealtimeAsrResult {
        private final String text;
        private final boolean isFinal;
        private final int resultType; // 0: 确定性结果, 1: 中间结果

        public RealtimeAsrResult(String text, boolean isFinal, int resultType) {
            this.text = text;
            this.isFinal = isFinal;
            this.resultType = resultType;
        }

        public String getText() { return text; }
        public boolean isFinal() { return isFinal; }
        public int getResultType() { return resultType; }
    }
}
