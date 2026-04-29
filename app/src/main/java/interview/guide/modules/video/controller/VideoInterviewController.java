package interview.guide.modules.video.controller;

import interview.guide.common.annotation.RateLimit;
import interview.guide.common.result.Result;
import interview.guide.modules.video.model.CreateVideoInterviewRequest;
import interview.guide.modules.video.model.FollowUpResultDTO;
import interview.guide.modules.video.model.NextQuestionResultDTO;
import interview.guide.modules.video.model.SubmitVoiceAnswerRequest;
import interview.guide.modules.video.model.VideoInterviewReportDTO;
import interview.guide.modules.video.model.VideoQuestionDTO;
import interview.guide.modules.video.model.VideoSessionDTO;
import interview.guide.modules.video.service.VideoSessionService;
import interview.guide.modules.video.service.VideoStorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

/**
 * 视频面试控制器
 */
@Slf4j
@RestController
@RequiredArgsConstructor
public class VideoInterviewController {

    private final VideoSessionService sessionService;
    private final VideoStorageService videoStorageService;

    /**
     * 创建视频面试会话
     */
    @PostMapping("/api/video-interview/sessions")
    @RateLimit(dimensions = {RateLimit.Dimension.GLOBAL, RateLimit.Dimension.IP}, count = 5)
    public Result<VideoSessionDTO> createSession(@RequestBody CreateVideoInterviewRequest request) {
        log.info("创建视频面试会话");
        VideoSessionDTO session = sessionService.createSession(request);
        return Result.success(session);
    }

    /**
     * 获取会话信息
     */
    @GetMapping("/api/video-interview/sessions/{sessionId}")
    public Result<VideoSessionDTO> getSession(@PathVariable String sessionId) {
        VideoSessionDTO session = sessionService.getSession(sessionId);
        return Result.success(session);
    }

    /**
     * 获取当前问题
     */
    @GetMapping("/api/video-interview/sessions/{sessionId}/question")
    public Result<Map<String, Object>> getCurrentQuestion(@PathVariable String sessionId) {
        VideoQuestionDTO question = sessionService.getCurrentQuestion(sessionId);
        if (question == null) {
            return Result.success(Map.of(
                "completed", true,
                "message", "所有问题已回答完毕"
            ));
        }
        return Result.success(Map.of(
            "completed", false,
            "question", question
        ));
    }

    /**
     * 提交语音答案
     */
    @PostMapping("/api/video-interview/sessions/{sessionId}/answers")
    @RateLimit(dimensions = {RateLimit.Dimension.GLOBAL}, count = 10)
    public Result<NextQuestionResultDTO> submitAnswer(
            @PathVariable String sessionId,
            @RequestBody SubmitVoiceAnswerRequest request) {
        log.info("提交语音答案: sessionId={}, questionIndex={}",
            sessionId, request.getQuestionIndex());
        request.setSessionId(sessionId);

        NextQuestionResultDTO result = sessionService.submitAnswer(request);
        return Result.success(result);
    }

    /**
     * 生成追问
     */
    @PostMapping("/api/video-interview/sessions/{sessionId}/follow-up")
    @RateLimit(dimensions = {RateLimit.Dimension.GLOBAL}, count = 10)
    public Result<FollowUpResultDTO> generateFollowUp(
            @PathVariable String sessionId,
            @RequestBody Map<String, Object> request) {
        log.info("生成追问: sessionId={}", sessionId);
        Integer questionIndex = (Integer) request.get("questionIndex");
        String previousAnswer = (String) request.get("previousAnswer");

        if (questionIndex == null || previousAnswer == null) {
            return Result.error("questionIndex and previousAnswer are required");
        }

        FollowUpResultDTO result = sessionService.generateFollowUp(sessionId, questionIndex, previousAnswer);
        return Result.success(result);
    }

    /**
     * 完成面试
     */
    @PostMapping("/api/video-interview/sessions/{sessionId}/complete")
    public Result<Void> completeInterview(@PathVariable String sessionId) {
        log.info("完成视频面试: {}", sessionId);
        sessionService.completeInterview(sessionId);
        return Result.success(null);
    }

    /**
     * 获取面试报告
     */
    @GetMapping("/api/video-interview/sessions/{sessionId}/report")
    public Result<VideoInterviewReportDTO> getReport(@PathVariable String sessionId) {
        log.info("生成视频面试报告: {}", sessionId);
        VideoInterviewReportDTO report = sessionService.getReport(sessionId);
        return Result.success(report);
    }

    /**
     * 删除会话
     */
    @DeleteMapping("/api/video-interview/sessions/{sessionId}")
    public Result<Void> deleteSession(@PathVariable String sessionId) {
        log.info("删除视频会话: {}", sessionId);
        sessionService.deleteSession(sessionId);
        return Result.success(null);
    }

    /**
     * 上传面试视频
     */
    @PostMapping(value = "/api/video-interview/sessions/{sessionId}/video", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Result<String> uploadVideo(
            @PathVariable String sessionId,
            @RequestParam("file") MultipartFile file) {
        log.info("上传面试视频: sessionId={}, fileName={}, size={}",
                sessionId, file.getOriginalFilename(), file.getSize());

        if (file.isEmpty()) {
            return Result.error("视频文件不能为空");
        }

        // 限制文件大小 (最大 500MB)
        long maxSize = 500 * 1024 * 1024;
        if (file.getSize() > maxSize) {
            return Result.error("视频文件大小不能超过 500MB");
        }

        String videoUrl = videoStorageService.uploadVideo(file, sessionId);
        log.info("视频上传成功: sessionId={}, videoUrl={}", sessionId, videoUrl);

        // 更新会话的视频URL
        sessionService.updateVideoUrl(sessionId, videoUrl);

        return Result.success(videoUrl);
    }

    /**
     * 获取视频访问URL
     */
    @GetMapping("/api/video-interview/sessions/{sessionId}/video-url")
    public Result<String> getVideoUrl(@PathVariable String sessionId) {
        String videoUrl = sessionService.getVideoUrl(sessionId);
        return Result.success(videoUrl);
    }
}
