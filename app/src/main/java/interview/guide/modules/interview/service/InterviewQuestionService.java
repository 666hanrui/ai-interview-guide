package interview.guide.modules.interview.service;

import interview.guide.common.ai.StructuredOutputInvoker;
import interview.guide.common.exception.BusinessException;
import interview.guide.common.exception.ErrorCode;
import interview.guide.modules.interview.model.InterviewDirection;
import interview.guide.modules.interview.model.InterviewQuestionDTO;
import interview.guide.modules.interview.model.InterviewQuestionDTO.QuestionType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.prompt.PromptTemplate;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 面试问题生成服务
 * 基于简历内容和面试方向生成针对性的面试问题
 */
@Service
public class InterviewQuestionService {
    
    private static final Logger log = LoggerFactory.getLogger(InterviewQuestionService.class);
    
    private final ChatClient chatClient;
    private final PromptTemplate systemPromptTemplate;
    private final PromptTemplate userPromptTemplate;
    private final BeanOutputConverter<QuestionListDTO> outputConverter;
    private final StructuredOutputInvoker structuredOutputInvoker;
    private final int followUpCount;
    
    private static final int MAX_FOLLOW_UP_COUNT = 2;
    
    // 中间DTO用于接收AI响应
    private record QuestionListDTO(
        List<QuestionDTO> questions
    ) {}
    
    private record QuestionDTO(
        String question,
        String type,
        String category,
        List<String> followUps
    ) {}
    
    public InterviewQuestionService(
            ChatClient.Builder chatClientBuilder,
            StructuredOutputInvoker structuredOutputInvoker,
            @Value("classpath:prompts/interview-question-system.st") Resource systemPromptResource,
            @Value("classpath:prompts/interview-question-user.st") Resource userPromptResource,
            @Value("${app.interview.follow-up-count:1}") int followUpCount) throws IOException {
        this.chatClient = chatClientBuilder.build();
        this.structuredOutputInvoker = structuredOutputInvoker;
        this.systemPromptTemplate = new PromptTemplate(systemPromptResource.getContentAsString(StandardCharsets.UTF_8));
        this.userPromptTemplate = new PromptTemplate(userPromptResource.getContentAsString(StandardCharsets.UTF_8));
        this.outputConverter = new BeanOutputConverter<>(QuestionListDTO.class);
        this.followUpCount = Math.max(0, Math.min(followUpCount, MAX_FOLLOW_UP_COUNT));
    }
    
    /**
     * 生成面试问题（默认后端方向）
     */
    public List<InterviewQuestionDTO> generateQuestions(String resumeText, int questionCount, List<String> historicalQuestions) {
        return generateQuestions(resumeText, questionCount, historicalQuestions, InterviewDirection.BACKEND);
    }
    
    /**
     * 生成面试问题
     * 
     * @param resumeText 简历文本
     * @param questionCount 问题总数（包括追问）
     * @param historicalQuestions 历史问题列表（可选）
     * @param direction 面试方向
     * @return 面试问题列表
     */
    public List<InterviewQuestionDTO> generateQuestions(String resumeText, int questionCount, 
                                                        List<String> historicalQuestions, InterviewDirection direction) {
        String resumeTextToUse = (resumeText == null || resumeText.isBlank()) 
            ? "通用候选人：无具体简历信息" 
            : resumeText;
        log.info("开始生成面试问题，方向: {}, 简历长度: {}, 问题数量: {}", 
            direction.getDisplayName(), resumeTextToUse.length(), questionCount);
        
        // 计算主问题数量
        int mainQuestionCount = Math.max(1, questionCount / (1 + followUpCount));
        
        // 根据方向计算问题分布
        QuestionDistribution distribution = calculateDistributionByDirection(mainQuestionCount, direction);
        
        try {
            // 加载系统提示词并填充direction
            String systemPrompt = systemPromptTemplate.render(Map.of("direction", direction.getDisplayName()));
            
            // 加载用户提示词并填充变量
            Map<String, Object> variables = new HashMap<>();
            variables.put("direction", direction.getDisplayName());
            variables.put("questionCount", mainQuestionCount);
            variables.put("projectCount", distribution.project);
            variables.put("basicCount", distribution.basic);
            variables.put("advancedCount", distribution.advanced);
            variables.put("practicalCount", distribution.practical);
            variables.put("scenarioCount", distribution.scenario);
            variables.put("followUpCount", followUpCount);
            variables.put("resumeText", resumeTextToUse);
            
            // 添加历史问题
            if (historicalQuestions != null && !historicalQuestions.isEmpty()) {
                String historicalText = String.join("\n", historicalQuestions);
                variables.put("historicalQuestions", historicalText);
            } else {
                variables.put("historicalQuestions", "暂无历史提问");
            }
            
            String userPrompt = userPromptTemplate.render(variables);
            
            // 添加格式指令到系统提示词
            String systemPromptWithFormat = systemPrompt + "\n\n" + outputConverter.getFormat();
            
            // 调用AI
            QuestionListDTO dto = structuredOutputInvoker.invoke(
                chatClient,
                systemPromptWithFormat,
                userPrompt,
                outputConverter,
                ErrorCode.INTERVIEW_QUESTION_GENERATION_FAILED,
                "面试问题生成失败：",
                "生成面试问题",
                log
            );
            
            // 转换为业务对象
            List<InterviewQuestionDTO> questions = convertToDTO(dto, direction);
            
            log.info("面试问题生成成功，方向: {}, 主问题数: {}", direction.getDisplayName(), questions.size());
            return questions;
            
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("生成面试问题失败", e);
            throw new BusinessException(ErrorCode.INTERVIEW_QUESTION_GENERATION_FAILED, 
                "面试问题生成失败：" + e.getMessage());
        }
    }
    
    /**
     * 根据方向计算问题分布
     */
    private QuestionDistribution calculateDistributionByDirection(int totalCount, InterviewDirection direction) {
        // 根据不同方向调整问题分布比例
        double projectRatio, basicRatio, advancedRatio, practicalRatio, scenarioRatio;
        
        switch (direction) {
            case BACKEND:
                projectRatio = 0.25;
                basicRatio = 0.25;
                advancedRatio = 0.25;
                practicalRatio = 0.15;
                scenarioRatio = 0.10;
                break;
            case FRONTEND:
                projectRatio = 0.25;
                basicRatio = 0.30;
                advancedRatio = 0.20;
                practicalRatio = 0.15;
                scenarioRatio = 0.10;
                break;
            case TESTING:
                projectRatio = 0.30;
                basicRatio = 0.20;
                advancedRatio = 0.20;
                practicalRatio = 0.20;
                scenarioRatio = 0.10;
                break;
            case DEVOPS:
                projectRatio = 0.25;
                basicRatio = 0.20;
                advancedRatio = 0.25;
                practicalRatio = 0.20;
                scenarioRatio = 0.10;
                break;
            case AI:
                projectRatio = 0.30;
                basicRatio = 0.20;
                advancedRatio = 0.25;
                practicalRatio = 0.15;
                scenarioRatio = 0.10;
                break;
            case DATA:
                projectRatio = 0.25;
                basicRatio = 0.25;
                advancedRatio = 0.25;
                practicalRatio = 0.15;
                scenarioRatio = 0.10;
                break;
            case MOBILE:
                projectRatio = 0.30;
                basicRatio = 0.25;
                advancedRatio = 0.20;
                practicalRatio = 0.15;
                scenarioRatio = 0.10;
                break;
            default:
                projectRatio = 0.25;
                basicRatio = 0.25;
                advancedRatio = 0.25;
                practicalRatio = 0.15;
                scenarioRatio = 0.10;
        }
        
        int project = Math.max(1, (int) Math.round(totalCount * projectRatio));
        int basic = Math.max(1, (int) Math.round(totalCount * basicRatio));
        int advanced = Math.max(1, (int) Math.round(totalCount * advancedRatio));
        int practical = Math.max(1, (int) Math.round(totalCount * practicalRatio));
        int scenario = Math.max(0, totalCount - project - basic - advanced - practical);
        
        return new QuestionDistribution(project, basic, advanced, practical, scenario);
    }
    
    /**
     * 转换DTO为业务对象
     */
    private List<InterviewQuestionDTO> convertToDTO(QuestionListDTO dto, InterviewDirection direction) {
        if (dto == null || dto.questions() == null || dto.questions().isEmpty()) {
            return new ArrayList<>();
        }
        
        List<InterviewQuestionDTO> result = new ArrayList<>();
        int index = 0;
        
        for (QuestionDTO q : dto.questions()) {
            // 添加主问题
            QuestionType type = parseQuestionType(q.type());
            result.add(InterviewQuestionDTO.create(
                index++,
                q.question(),
                type,
                q.category()
            ));
            
            // 添加追问
            if (q.followUps() != null) {
                for (String followUp : q.followUps()) {
                    result.add(InterviewQuestionDTO.create(
                        index++,
                        followUp,
                        type,
                        q.category() + " - 追问",
                        true,  // isFollowUp
                        index - 2  // parentQuestionIndex
                    ));
                }
            }
        }
        
        return result;
    }
    
    /**
     * 解析问题类型
     */
    private QuestionType parseQuestionType(String type) {
        if (type == null) {
            return QuestionType.BASIC;
        }
        
        try {
            return QuestionType.valueOf(type.toUpperCase());
        } catch (IllegalArgumentException e) {
            // 映射旧类型到新类型
            return switch (type.toUpperCase()) {
                case "JAVA_BASIC", "JAVA_COLLECTION", "JAVA_CONCURRENT" -> QuestionType.BASIC;
                case "MYSQL", "REDIS" -> QuestionType.ADVANCED;
                case "SPRING", "SPRING_BOOT" -> QuestionType.ADVANCED;
                case "PROJECT" -> QuestionType.PROJECT;
                default -> QuestionType.BASIC;
            };
        }
    }
    
    /**
     * 问题分布
     */
    private record QuestionDistribution(
        int project,
        int basic,
        int advanced,
        int practical,
        int scenario
    ) {}
}
