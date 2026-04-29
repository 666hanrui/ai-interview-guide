package interview.guide.modules.video.websocket;

import interview.guide.modules.video.model.FollowUpResultDTO;
import interview.guide.modules.video.model.SubmitVoiceAnswerRequest;
import interview.guide.modules.video.model.WebSocketMessage;
import interview.guide.modules.video.service.VideoSessionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.Map;

/**
 * 视频面试 WebSocket 控制器
 * 处理实时语音问答消息
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class VideoInterviewWebSocketController {

    private final VideoSessionService sessionService;
    private final SimpMessagingTemplate messagingTemplate;

    /**
     * 处理客户端发送的语音答案
     * 客户端发送: /app/video-interview/answer/{sessionId}
     * 服务端回应: /topic/video-interview/{sessionId}
     */
    @MessageMapping("/video-interview/answer/{sessionId}")
    @SendTo("/topic/video-interview/{sessionId}")
    public WebSocketMessage handleVoiceAnswer(
            @DestinationVariable String sessionId,
            WebSocketMessage message) {
        log.info("收到语音答案: sessionId={}, type={}", sessionId, message.getType());

        try {
            // 获取消息中的数据
            Map<String, Object> data = (Map<String, Object>) message.getPayload();
            Integer questionIndex = (Integer) data.get("questionIndex");
            String voiceText = (String) data.get("voiceText");

            if (questionIndex == null || voiceText == null) {
                return WebSocketMessage.error(sessionId, "Invalid message format");
            }

            // 提交答案
            SubmitVoiceAnswerRequest answerRequest = SubmitVoiceAnswerRequest.builder()
                .sessionId(sessionId)
                .questionIndex(questionIndex)
                .voiceText(voiceText)
                .build();
            sessionService.submitAnswer(answerRequest);

            // 检查是否需要追问
            FollowUpResultDTO followUpResult = sessionService.generateFollowUp(sessionId, questionIndex, voiceText);

            if (followUpResult.isHasFollowUp() && followUpResult.getFollowUpQuestion() != null) {
                // 有追问，返回追问问题
                return WebSocketMessage.followUp(sessionId, followUpResult.getFollowUpQuestion().getQuestion());
            }

            // 没有追问，获取下一题
            var nextQuestion = sessionService.getCurrentQuestion(sessionId);
            if (nextQuestion == null) {
                return WebSocketMessage.end(sessionId);
            }

            return WebSocketMessage.nextQuestion(sessionId, nextQuestion.getQuestion());

        } catch (Exception e) {
            log.error("处理语音答案失败: {}", e.getMessage(), e);
            return WebSocketMessage.error(sessionId, "处理失败: " + e.getMessage());
        }
    }

    /**
     * 处理客户端心跳
     */
    @MessageMapping("/video-interview/heartbeat/{sessionId}")
    public void handleHeartbeat(
            @DestinationVariable String sessionId,
            WebSocketMessage message) {
        log.debug("收到心跳: sessionId={}", sessionId);
        // 回应心跳
        messagingTemplate.convertAndSend(
            "/topic/video-interview/" + sessionId,
            WebSocketMessage.heartbeat(sessionId)
        );
    }

    /**
     * 客户端加入会话
     */
    @MessageMapping("/video-interview/join/{sessionId}")
    @SendTo("/topic/video-interview/{sessionId}")
    public WebSocketMessage handleJoin(
            @DestinationVariable String sessionId,
            WebSocketMessage message) {
        log.info("客户端加入会话: sessionId={}", sessionId);

        // 返回欢迎消息和第一题
        var firstQuestion = sessionService.getCurrentQuestion(sessionId);
        if (firstQuestion != null) {
            return WebSocketMessage.question(sessionId, firstQuestion.getQuestion());
        }

        return WebSocketMessage.builder()
            .type("welcome")
            .sessionId(sessionId)
            .payload("欢迎参加AI视频面试")
            .timestamp(System.currentTimeMillis())
            .build();
    }

    /**
     * 结束面试
     */
    @MessageMapping("/video-interview/end/{sessionId}")
    @SendTo("/topic/video-interview/{sessionId}")
    public WebSocketMessage handleEnd(
            @DestinationVariable String sessionId,
            WebSocketMessage message) {
        log.info("面试结束请求: sessionId={}", sessionId);
        sessionService.completeInterview(sessionId);
        return WebSocketMessage.end(sessionId);
    }
}
