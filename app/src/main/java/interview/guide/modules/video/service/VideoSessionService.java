package interview.guide.modules.video.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import interview.guide.common.exception.BusinessException;
import interview.guide.common.exception.ErrorCode;
import interview.guide.common.model.AsyncTaskStatus;
import interview.guide.modules.interview.model.InterviewDirection;
import interview.guide.modules.interview.model.InterviewQuestionDTO;
import interview.guide.modules.interview.service.InterviewQuestionService;
import interview.guide.modules.video.model.*;
import interview.guide.modules.video.repository.VideoSessionRepository;
import interview.guide.modules.video.service.evaluation.EvaluationResultDTO;
import interview.guide.modules.video.service.evaluation.MultiModalEvaluationService;
import interview.guide.modules.video.service.evaluation.MultiModalEvaluationService.QuestionAnswer;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 视频面试会话服务
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class VideoSessionService {

    private final VideoSessionRepository videoSessionRepository;
    private final InterviewQuestionService questionService;
    private final MultiModalEvaluationService evaluationService;
    private final ObjectMapper objectMapper;

    // 内存缓存会话问题列表（避免每次从DB反序列化）
    private final Map<String, List<VideoQuestionDTO>> sessionQuestionsCache = new ConcurrentHashMap<>();

    // 内存缓存追问计数
    private final Map<String, Integer> sessionFollowUpCountCache = new ConcurrentHashMap<>();

    // 最大追问次数
    private static final int MAX_FOLLOW_UP_COUNT = 2;

    /**
     * 创建视频面试会话
     */
    @Transactional
    public VideoSessionDTO createSession(CreateVideoInterviewRequest request) {
        String sessionId = UUID.randomUUID().toString().replace("-", "").substring(0, 16);

        log.info("创建视频面试会话: {}, resumeId: {}", sessionId, request.getResumeId());

        // 获取历史问题
        List<String> historicalQuestions = null;

        // 生成面试问题
        InterviewDirection direction = InterviewDirection.BACKEND;
        if (request.getDirection() != null) {
            try {
                direction = InterviewDirection.valueOf(request.getDirection());
            } catch (IllegalArgumentException ignored) {}
        }

        List<InterviewQuestionDTO> questions = questionService.generateQuestions(
            request.getResumeText(),
            request.getQuestionCount() != null ? request.getQuestionCount() : 5,
            historicalQuestions,
            direction
        );

        // 转换为 VideoQuestionDTO
        List<VideoQuestionDTO> videoQuestions = new ArrayList<>();
        for (int i = 0; i < questions.size(); i++) {
            InterviewQuestionDTO q = questions.get(i);
            videoQuestions.add(VideoQuestionDTO.builder()
                .index(i)
                .question(q.question())
                .category(q.category())
                .answer(null)
                .score(null)
                .feedback(null)
                .build());
        }

        // 缓存问题列表
        sessionQuestionsCache.put(sessionId, videoQuestions);

        // 保存到数据库
        VideoSessionEntity entity = new VideoSessionEntity();
        entity.setSessionId(sessionId);
        entity.setResumeText(request.getResumeText());
        entity.setQuestionCount(questions.size());
        entity.setCurrentQuestionIndex(0);
        entity.setStatus(VideoSessionEntity.VideoSessionStatus.CREATED);
        entity.setDirection(direction.name());
        entity.setCreatedAt(LocalDateTime.now());
        videoSessionRepository.save(entity);

        return VideoSessionDTO.builder()
            .sessionId(sessionId)
            .resumeText(request.getResumeText())
            .resumeId(request.getResumeId())
            .questionCount(questions.size())
            .currentQuestionIndex(0)
            .status(VideoSessionStatus.CREATED)
            .direction(direction.name())
            .questions(videoQuestions)
            .build();
    }

    /**
     * 获取会话信息
     */
    public VideoSessionDTO getSession(String sessionId) {
        VideoSessionEntity entity = findBySessionId(sessionId);
        return toDTO(entity);
    }

    /**
     * 获取当前问题
     */
    public VideoQuestionDTO getCurrentQuestion(String sessionId) {
        List<VideoQuestionDTO> questions = sessionQuestionsCache.get(sessionId);
        if (questions == null) {
            VideoSessionEntity entity = findBySessionId(sessionId);
            questions = loadQuestionsFromEntity(entity);
        }

        VideoSessionEntity entity = findBySessionId(sessionId);
        int currentIndex = entity.getCurrentQuestionIndex();

        if (currentIndex >= questions.size()) {
            return null;
        }

        // 更新状态为进行中
        if (entity.getStatus() == VideoSessionEntity.VideoSessionStatus.CREATED) {
            entity.setStatus(VideoSessionEntity.VideoSessionStatus.IN_PROGRESS);
            entity.setStartedAt(LocalDateTime.now());
            videoSessionRepository.save(entity);
        }

        return questions.get(currentIndex);
    }

    /**
     * 生成追问
     * @param sessionId 会话ID
     * @param questionIndex 当前问题索引
     * @param previousAnswer 用户上一个回答
     * @return 追问结果DTO
     */
    public FollowUpResultDTO generateFollowUp(String sessionId, int questionIndex, String previousAnswer) {
        log.info("生成追问: sessionId={}, questionIndex={}", sessionId, questionIndex);

        // 获取当前追问次数
        String followUpKey = sessionId + "_" + questionIndex;
        int currentFollowUpCount = sessionFollowUpCountCache.getOrDefault(followUpKey, 0);

        // 检查是否超过最大追问次数
        if (currentFollowUpCount >= MAX_FOLLOW_UP_COUNT) {
            log.info("追问次数已达上限: sessionId={}, questionIndex={}, count={}",
                sessionId, questionIndex, currentFollowUpCount);
            return FollowUpResultDTO.builder()
                .hasFollowUp(false)
                .followUpQuestion(null)
                .build();
        }

        // 简单判断：基于回答长度和质量决定是否生成追问
        // 实际项目中可以调用 AI 分析回答质量
        boolean shouldFollowUp = shouldGenerateFollowUp(previousAnswer);

        if (!shouldFollowUp) {
            log.info("AI决定不生成追问: sessionId={}, questionIndex={}", sessionId, questionIndex);
            return FollowUpResultDTO.builder()
                .hasFollowUp(false)
                .followUpQuestion(null)
                .build();
        }

        // 增加追问计数
        sessionFollowUpCountCache.put(followUpKey, currentFollowUpCount + 1);

        // 获取原问题信息
        List<VideoQuestionDTO> questions = sessionQuestionsCache.get(sessionId);
        if (questions == null) {
            VideoSessionEntity entity = findBySessionId(sessionId);
            questions = loadQuestionsFromEntity(entity);
        }

        if (questionIndex >= questions.size()) {
            return FollowUpResultDTO.builder()
                .hasFollowUp(false)
                .followUpQuestion(null)
                .build();
        }

        VideoQuestionDTO parentQuestion = questions.get(questionIndex);

        // 生成追问问题
        String followUpQuestion = generateFollowUpQuestion(parentQuestion.getQuestion(), previousAnswer);

        VideoQuestionDTO followUp = VideoQuestionDTO.builder()
            .index(questionIndex + 1000 + currentFollowUpCount)  // 使用特殊索引标识追问
            .question(followUpQuestion)
            .category("追问")
            .answer(null)
            .score(null)
            .feedback(null)
            .build();

        log.info("生成追问成功: sessionId={}, questionIndex={}, followUpCount={}, question={}",
            sessionId, questionIndex, currentFollowUpCount + 1, followUpQuestion);

        return FollowUpResultDTO.builder()
            .hasFollowUp(true)
            .followUpQuestion(followUp)
            .build();
    }

    /**
     * 判断是否应该生成追问
     * 简单规则：回答长度在20-200字符之间时，有50%概率生成追问
     */
    private boolean shouldGenerateFollowUp(String previousAnswer) {
        if (previousAnswer == null || previousAnswer.trim().length() < 20) {
            return false;
        }
        int length = previousAnswer.trim().length();
        // 回答太长或太短都不需要追问
        if (length > 500) {
            return false;
        }
        // 回答长度适中时，50%概率生成追问
        return Math.random() < 0.5;
    }

    /**
     * 生成追问问题（基于规则简单生成）
     * 实际项目中应调用 AI 服务生成更智能的追问
     */
    private String generateFollowUpQuestion(String originalQuestion, String previousAnswer) {
        // 简单的规则-based 追问生成
        // 实际项目中应该调用 AI 服务
        if (previousAnswer.length() < 50) {
            return "能详细说一下吗？你刚才的回答比较简略。";
        }
        if (previousAnswer.contains("使用") || previousAnswer.contains("用到")) {
            return "你提到使用了相关技术，能具体说说你是怎么用的吗？遇到了什么难点？";
        }
        if (previousAnswer.contains("项目") || previousAnswer.contains("我")) {
            return "在这个项目中，你的具体职责是什么？你负责了哪些模块？";
        }
        return "关于这个问题，你能再补充一些细节吗？";
    }

    /**
     * 提交语音答案
     * @return 包含是否完成、是否有下一题、以及下一题内容的响应
     */
    @Transactional
    public NextQuestionResultDTO submitAnswer(SubmitVoiceAnswerRequest request) {
        // 获取问题列表（从缓存或数据库）
        List<VideoQuestionDTO> questions;
        VideoSessionEntity entity;
        int targetIndex;

        // 整个答案更新操作原子化，避免与 triggerAsyncEvaluation 产生race condition
        synchronized (this) {
            questions = sessionQuestionsCache.get(request.getSessionId());
            if (questions == null) {
                entity = findBySessionId(request.getSessionId());
                questions = loadQuestionsFromEntity(entity);
            } else {
                entity = findBySessionId(request.getSessionId());
            }

            // 获取当前问题的索引（用于更新答案）
            targetIndex = request.getQuestionIndex();
            if (targetIndex < 0 || targetIndex >= questions.size()) {
                log.warn("无效的问题索引: sessionId={}, index={}, size={}",
                    request.getSessionId(), targetIndex, questions.size());
                throw new BusinessException(ErrorCode.INTERVIEW_SESSION_NOT_FOUND);
            }

            // 更新答案
            VideoQuestionDTO question = questions.get(targetIndex);
            question.setAnswer(request.getVoiceText());
            question.setVoiceDuration(request.getVoiceDuration());

            // 更新缓存中的问题列表
            sessionQuestionsCache.put(request.getSessionId(), questions);
        }

        // 移动到下一题（只有当前索引位置的答案被更新，不自动推进）
        // 前进逻辑由调用方控制（对于主问题才前进，追问不前进）
        int newIndex = entity.getCurrentQuestionIndex();
        boolean isMainQuestion = targetIndex < 1000;  // 追问索引 >= 1000
        log.info("[VideoSession] submitAnswer: sessionId={}, targetIndex={}, currentQuestionIndex={}, isMainQuestion={}",
            request.getSessionId(), targetIndex, newIndex, isMainQuestion);
        if (isMainQuestion && targetIndex == newIndex) {
            // 只有按顺序回答当前问题才更新进度（防止跳过或重复回答导致错误推进）
            newIndex = newIndex + 1;
            entity.setCurrentQuestionIndex(newIndex);
            log.info("[VideoSession] Progress advanced: newIndex={}, questions.size={}", newIndex, questions.size());
        } else {
            log.warn("[VideoSession] Progress NOT advanced: targetIndex={}, currentQuestionIndex={}, isMainQuestion={}",
                targetIndex, newIndex, isMainQuestion);
        }

        boolean hasNext = newIndex < questions.size();
        log.info("[VideoSession] hasNext={}, newIndex={}, questions.size={}", hasNext, newIndex, questions.size());
        if (!hasNext) {
            entity.setStatus(VideoSessionEntity.VideoSessionStatus.COMPLETED);
            entity.setEndedAt(LocalDateTime.now());
        }

        // 保存到数据库
        videoSessionRepository.save(entity);

        // 获取下一题
        VideoQuestionDTO nextQuestion = hasNext ? questions.get(newIndex) : null;

        log.info("视频会话 {} 提交答案: 问题{}, 剩余{}题, hasNext={}",
            request.getSessionId(), targetIndex, questions.size() - newIndex, hasNext);

        return NextQuestionResultDTO.builder()
            .completed(!hasNext)
            .hasNext(hasNext)
            .nextQuestion(nextQuestion)
            .build();
    }

    /**
     * 完成面试
     */
    @Transactional
    public void completeInterview(String sessionId) {
        VideoSessionEntity entity = findBySessionId(sessionId);
        entity.setStatus(VideoSessionEntity.VideoSessionStatus.COMPLETED);
        entity.setEvaluationStatus(VideoSessionEntity.EvaluationStatus.PENDING);
        entity.setEndedAt(LocalDateTime.now());
        videoSessionRepository.save(entity);
        log.info("视频面试 {} 已完成，触发AI评估", sessionId);

        // 异步触发多模态评估
        triggerAsyncEvaluation(sessionId);
    }

    /**
     * 触发异步AI评估
     */
    private void triggerAsyncEvaluation(String sessionId) {
        try {
            List<VideoQuestionDTO> questions;
            VideoSessionEntity entity;
            synchronized (this) {
                questions = sessionQuestionsCache.get(sessionId);
                entity = findBySessionId(sessionId);
                if (questions == null) {
                    questions = loadQuestionsFromEntity(entity);
                }
                // 更新状态为评估中
                entity.setEvaluationStatus(VideoSessionEntity.EvaluationStatus.EVALUATING);
                videoSessionRepository.save(entity);
            }

            // 获取视频URL
            String videoUrl = entity.getVideoUrl();

            // 构建题目-答案对
            List<QuestionAnswer> qaList = questions.stream()
                    .filter(q -> q.getAnswer() != null && !q.getAnswer().isEmpty())
                    .map(q -> new QuestionAnswer(q.getQuestion(), q.getAnswer()))
                    .toList();

            if (qaList.isEmpty()) {
                log.warn("会话 {} 没有可评估的回答，跳过AI评估", sessionId);
                updateEvaluationStatus(sessionId, VideoSessionEntity.EvaluationStatus.COMPLETED, null);
                return;
            }

            // 异步执行评估（不阻塞主流程）
            Thread.startVirtualThread(() -> {
                try {
                    EvaluationResultDTO result;
                    if (videoUrl != null && !videoUrl.isEmpty()) {
                        // 真实视频评估
                        log.info("开始多模态评估，视频URL: {}", videoUrl);
                        result = evaluationService.evaluate(videoUrl, qaList);
                    } else {
                        // 无视频时使用模拟评估
                        log.info("无视频URL，使用模拟评估");
                        result = evaluationService.simulateEvaluate(qaList);
                    }
                    saveEvaluationResult(sessionId, result);
                } catch (Exception e) {
                    log.error("AI评估失败: sessionId={}", sessionId, e);
                    updateEvaluationStatus(sessionId, VideoSessionEntity.EvaluationStatus.FAILED, null);
                }
            });

        } catch (Exception e) {
            log.error("触发评估失败: sessionId={}", sessionId, e);
        }
    }

    /**
     * 更新评估状态
     */
    private void updateEvaluationStatus(String sessionId, VideoSessionEntity.EvaluationStatus status, String resultJson) {
        try {
            VideoSessionEntity entity = findBySessionId(sessionId);
            entity.setEvaluationStatus(status);
            if (resultJson != null) {
                entity.setEvaluationResult(resultJson);
            }
            videoSessionRepository.save(entity);
            log.info("评估状态更新: sessionId={}, status={}", sessionId, status);
        } catch (Exception e) {
            log.error("更新评估状态失败", e);
        }
    }

    /**
     * 保存评估结果到数据库
     */
    private void saveEvaluationResult(String sessionId, EvaluationResultDTO result) {
        try {
            String resultJson = objectMapper.writeValueAsString(result);
            updateEvaluationStatus(sessionId, VideoSessionEntity.EvaluationStatus.COMPLETED, resultJson);
            log.info("AI评估完成: sessionId={}, overallScore={}, model={}",
                    sessionId, result.getOverallScore(), result.getModelUsed());
        } catch (Exception e) {
            log.error("保存评估结果失败", e);
            updateEvaluationStatus(sessionId, VideoSessionEntity.EvaluationStatus.FAILED, null);
        }
    }

    /**
     * 获取面试报告
     */
    public VideoInterviewReportDTO getReport(String sessionId) {
        VideoSessionEntity entity = findBySessionId(sessionId);
        List<VideoQuestionDTO> questions = sessionQuestionsCache.get(sessionId);
        if (questions == null) {
            questions = loadQuestionsFromEntity(entity);
        }

        // 构建8维度评估列表
        List<VideoInterviewReportDTO.DimensionScoreDTO> dimensionScores = new ArrayList<>();

        // 如果有评估结果，使用真实评估；否则使用模拟数据
        if (entity.getEvaluationStatus() == VideoSessionEntity.EvaluationStatus.COMPLETED
                && entity.getEvaluationResult() != null) {
            try {
                EvaluationResultDTO evalResult = objectMapper.readValue(
                        entity.getEvaluationResult(), EvaluationResultDTO.class);

                // 转换维度评估
                if (evalResult.getDimensionEvaluations() != null) {
                    dimensionScores = evalResult.getDimensionEvaluations().stream()
                            .map(dim -> VideoInterviewReportDTO.DimensionScoreDTO.builder()
                                    .dimension(dim.getDimension())
                                    .dimensionName(dim.getDimensionName())
                                    .score(dim.getScore())
                                    .comment(dim.getComment())
                                    .build())
                            .toList();
                }

                // 构建报告
                return VideoInterviewReportDTO.builder()
                        .sessionId(sessionId)
                        .totalScore(evalResult.getOverallScore())
                        .overallComment(evalResult.getOverallComment())
                        .improvementSuggestions(evalResult.getImprovementSuggestions() != null
                                ? String.join("；", evalResult.getImprovementSuggestions()) : null)
                        .evaluationStatus(entity.getEvaluationStatus().name())
                        .evaluationModel(evalResult.getModelUsed())
                        .evaluationTimeMs(evalResult.getEvaluationTimeMs())
                        .dimensionScores(dimensionScores)
                        .questionEvaluations(questions.stream()
                                .map(q -> VideoInterviewReportDTO.QuestionEvaluationDTO.builder()
                                        .index(q.getIndex())
                                        .question(q.getQuestion())
                                        .answer(q.getAnswer())
                                        .score(q.getScore() != null ? q.getScore() : evalResult.getOverallScore())
                                        .feedback(q.getFeedback() != null ? q.getFeedback() : evalResult.getOverallComment())
                                        .build())
                                .toList())
                        .scoreBreakdown(VideoInterviewReportDTO.ScoreBreakdownDTO.builder()
                                .technicalScore(dimensionScores.isEmpty() ? evalResult.getOverallScore()
                                        : dimensionScores.stream()
                                                .filter(d -> "technical_accuracy".equals(d.getDimension()))
                                                .findFirst().map(VideoInterviewReportDTO.DimensionScoreDTO::getScore)
                                                .orElse(evalResult.getOverallScore()))
                                .communicationScore(dimensionScores.isEmpty() ? evalResult.getOverallScore()
                                        : dimensionScores.stream()
                                                .filter(d -> "clarity".equals(d.getDimension()) || "speaking_pace".equals(d.getDimension()))
                                                .findFirst().map(VideoInterviewReportDTO.DimensionScoreDTO::getScore)
                                                .orElse(evalResult.getOverallScore()))
                                .projectScore(evalResult.getOverallScore())
                                .overallScore(evalResult.getOverallScore())
                                .build())
                        .build();

            } catch (Exception e) {
                log.error("解析评估结果失败", e);
            }
        }

        // 回退到模拟数据或题目自带评分
        final List<VideoInterviewReportDTO.DimensionScoreDTO> finalDimensionScores = dimensionScores;
        return VideoInterviewReportDTO.builder()
                .sessionId(sessionId)
                .totalScore(85)
                .overallComment("面试表现良好，展现了较强的技术能力")
                .evaluationStatus(entity.getEvaluationStatus() != null ? entity.getEvaluationStatus().name() : "PENDING")
                .dimensionScores(finalDimensionScores.isEmpty() ? null : finalDimensionScores)
                .questionEvaluations(questions.stream()
                        .map(q -> VideoInterviewReportDTO.QuestionEvaluationDTO.builder()
                                .index(q.getIndex())
                                .question(q.getQuestion())
                                .answer(q.getAnswer())
                                .score(q.getScore() != null ? q.getScore() : 80)
                                .feedback(q.getFeedback() != null ? q.getFeedback() : "回答完整")
                                .build())
                        .toList())
                .scoreBreakdown(VideoInterviewReportDTO.ScoreBreakdownDTO.builder()
                        .technicalScore(85)
                        .communicationScore(88)
                        .projectScore(82)
                        .overallScore(85)
                        .build())
                .build();
    }

    /**
     * 删除会话
     */
    @Transactional
    public void deleteSession(String sessionId) {
        videoSessionRepository.deleteBySessionId(sessionId);
        sessionQuestionsCache.remove(sessionId);
        log.info("删除视频会话: {}", sessionId);
    }

    /**
     * 更新会话视频URL
     */
    @Transactional
    public void updateVideoUrl(String sessionId, String videoUrl) {
        VideoSessionEntity entity = findBySessionId(sessionId);
        entity.setVideoUrl(videoUrl);
        videoSessionRepository.save(entity);
        log.info("更新视频URL: sessionId={}, videoUrl={}", sessionId, videoUrl);
    }

    /**
     * 获取会话视频URL
     */
    public String getVideoUrl(String sessionId) {
        VideoSessionEntity entity = findBySessionId(sessionId);
        return entity.getVideoUrl();
    }

    private VideoSessionEntity findBySessionId(String sessionId) {
        return videoSessionRepository.findBySessionId(sessionId)
            .orElseThrow(() -> new BusinessException(ErrorCode.INTERVIEW_SESSION_NOT_FOUND));
    }

    private VideoSessionDTO toDTO(VideoSessionEntity entity) {
        List<VideoQuestionDTO> questions = sessionQuestionsCache.get(entity.getSessionId());
        if (questions == null) {
            questions = loadQuestionsFromEntity(entity);
        }

        return VideoSessionDTO.builder()
            .sessionId(entity.getSessionId())
            .resumeText(entity.getResumeText())
            .resumeId(entity.getResume() != null ? entity.getResume().getId() : null)
            .questionCount(entity.getQuestionCount())
            .currentQuestionIndex(entity.getCurrentQuestionIndex())
            .status(convertStatus(entity.getStatus()))
            .direction(entity.getDirection())
            .videoUrl(entity.getVideoUrl())
            .totalDuration(entity.getTotalDuration())
            .questions(questions)
            .build();
    }

    private List<VideoQuestionDTO> loadQuestionsFromEntity(VideoSessionEntity entity) {
        // 从数据库加载时创建空的答案列表
        List<VideoQuestionDTO> questions = new ArrayList<>();
        // 这里需要从其他存储加载实际问答记录
        // 暂时返回空列表，实际实现需要关联 Answer 表
        sessionQuestionsCache.put(entity.getSessionId(), questions);
        return questions;
    }

    private VideoSessionStatus convertStatus(VideoSessionEntity.VideoSessionStatus status) {
        return switch (status) {
            case CREATED -> VideoSessionStatus.CREATED;
            case IN_PROGRESS -> VideoSessionStatus.IN_PROGRESS;
            case INTERRUPTED -> VideoSessionStatus.INTERRUPTED;
            case COMPLETED -> VideoSessionStatus.COMPLETED;
            case EVALUATED -> VideoSessionStatus.EVALUATED;
        };
    }
}
