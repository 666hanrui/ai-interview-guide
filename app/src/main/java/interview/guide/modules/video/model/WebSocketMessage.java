package interview.guide.modules.video.model;

import lombok.Builder;
import lombok.Data;

/**
 * WebSocket 消息 DTO
 */
@Data
@Builder
public class WebSocketMessage {
    private String type;      // question/answer/heartbeat/end
    private String sessionId;
    private Object payload;
    private Long timestamp;

    public static WebSocketMessage question(String sessionId, String question) {
        return WebSocketMessage.builder()
            .type("question")
            .sessionId(sessionId)
            .payload(question)
            .timestamp(System.currentTimeMillis())
            .build();
    }

    public static WebSocketMessage answer(String sessionId, String voiceText) {
        return WebSocketMessage.builder()
            .type("answer")
            .sessionId(sessionId)
            .payload(voiceText)
            .timestamp(System.currentTimeMillis())
            .build();
    }

    public static WebSocketMessage heartbeat(String sessionId) {
        return WebSocketMessage.builder()
            .type("heartbeat")
            .sessionId(sessionId)
            .payload("pong")
            .timestamp(System.currentTimeMillis())
            .build();
    }

    public static WebSocketMessage end(String sessionId) {
        return WebSocketMessage.builder()
            .type("end")
            .sessionId(sessionId)
            .payload("面试已结束")
            .timestamp(System.currentTimeMillis())
            .build();
    }

    public static WebSocketMessage error(String sessionId, String error) {
        return WebSocketMessage.builder()
            .type("error")
            .sessionId(sessionId)
            .payload(error)
            .timestamp(System.currentTimeMillis())
            .build();
    }

    /**
     * 追问消息
     */
    public static WebSocketMessage followUp(String sessionId, String followUpQuestion) {
        return WebSocketMessage.builder()
            .type("follow_up")
            .sessionId(sessionId)
            .payload(followUpQuestion)
            .timestamp(System.currentTimeMillis())
            .build();
    }

    /**
     * 追问结束，继续下一题
     */
    public static WebSocketMessage nextQuestion(String sessionId, String nextQuestion) {
        return WebSocketMessage.builder()
            .type("next_question")
            .sessionId(sessionId)
            .payload(nextQuestion)
            .timestamp(System.currentTimeMillis())
            .build();
    }
}
