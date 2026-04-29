package interview.guide.modules.voice.websocket;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import interview.guide.modules.voice.service.XunfeiRealtimeAsrService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.AbstractWebSocketHandler;

import java.io.IOException;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 语音面试WebSocket处理器
 * 处理前端WebSocket连接，转发音频到讯飞并返回识别结果
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class VoiceInterviewWebSocketHandler extends AbstractWebSocketHandler {

    private final XunfeiRealtimeAsrService realtimeAsrService;

    // 存储WebSocket会话与讯飞会话的映射
    private final Map<String, String> sessionMapping = new ConcurrentHashMap<>();
    // 存储活跃的WebSocket会话
    private final Map<String, WebSocketSession> wsSessions = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        String sessionId = session.getId();
        log.info("语音面试WebSocket连接已建立: sessionId={}", sessionId);

        // 创建讯飞实时语音听写会话
        CompletableFuture<Void> future = realtimeAsrService.createSession(
                sessionId,
                // 识别结果回调
                result -> {
                    try {
                        JsonObject response = new JsonObject();
                        response.addProperty("type", "asr_result");
                        response.addProperty("text", result.getText());
                        response.addProperty("isFinal", result.isFinal());
                        sendMessage(session, response.toString());
                    } catch (Exception e) {
                        log.error("发送识别结果失败", e);
                    }
                },
                // 错误回调
                error -> {
                    try {
                        JsonObject response = new JsonObject();
                        response.addProperty("type", "error");
                        response.addProperty("message", error.getMessage());
                        sendMessage(session, response.toString());
                    } catch (Exception e) {
                        log.error("发送错误消息失败", e);
                    }
                },
                // 完成回调
                () -> {
                    try {
                        JsonObject response = new JsonObject();
                        response.addProperty("type", "complete");
                        sendMessage(session, response.toString());
                    } catch (Exception e) {
                        log.error("发送完成消息失败", e);
                    }
                }
        );

        // 等待讯飞连接建立
        future.whenComplete((v, ex) -> {
            try {
                if (ex == null) {
                    JsonObject response = new JsonObject();
                    response.addProperty("type", "connected");
                    sendMessage(session, response.toString());
                    wsSessions.put(sessionId, session);
                    sessionMapping.put(sessionId, sessionId);
                } else {
                    JsonObject response = new JsonObject();
                    response.addProperty("type", "error");
                    response.addProperty("message", "连接讯飞服务失败: " + ex.getMessage());
                    sendMessage(session, response.toString());
                }
            } catch (Exception e) {
                log.error("发送连接结果失败", e);
            }
        });
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        String sessionId = session.getId();
        String payload = message.getPayload();

        try {
            JsonObject json = JsonParser.parseString(payload).getAsJsonObject();
            String type = json.has("type") ? json.get("type").getAsString() : "";

            switch (type) {
                case "audio" -> {
                    // 接收Base64编码的音频数据并转发到讯飞
                    if (json.has("data")) {
                        String audioBase64 = json.get("data").getAsString();
                        byte[] audioData = Base64.getDecoder().decode(audioBase64);
                        realtimeAsrService.sendAudio(sessionId, audioData);
                    }
                }
                case "end_audio" -> {
                    // 结束音频发送
                    realtimeAsrService.endAudio(sessionId);
                }
                case "stop" -> {
                    // 停止识别
                    realtimeAsrService.closeSession(sessionId);
                }
                default -> {
                    log.warn("未知消息类型: {}", type);
                }
            }
        } catch (Exception e) {
            log.error("处理WebSocket消息失败: sessionId={}", sessionId, e);
            JsonObject response = new JsonObject();
            response.addProperty("type", "error");
            response.addProperty("message", "处理消息失败: " + e.getMessage());
            sendMessage(session, response.toString());
        }
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) throws Exception {
        String sessionId = session.getId();
        log.error("语音面试WebSocket传输错误: sessionId={}", sessionId, exception);
        cleanup(sessionId);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        String sessionId = session.getId();
        log.info("语音面试WebSocket连接关闭: sessionId={}, status={}", sessionId, status);
        cleanup(sessionId);
    }

    @Override
    public boolean supportsPartialMessages() {
        return false;
    }

    /**
     * 发送消息到WebSocket会话
     */
    private void sendMessage(WebSocketSession session, String message) throws IOException {
        if (session.isOpen()) {
            synchronized (session) {
                session.sendMessage(new TextMessage(message));
            }
        }
    }

    /**
     * 清理会话资源
     */
    private void cleanup(String sessionId) {
        wsSessions.remove(sessionId);
        sessionMapping.remove(sessionId);
        realtimeAsrService.closeSession(sessionId);
    }
}
