package interview.guide.modules.video.model;

import interview.guide.modules.resume.model.ResumeEntity;
import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;

import java.time.LocalDateTime;

/**
 * 视频面试会话实体
 */
@Data
@NoArgsConstructor
@Entity
@Table(name = "video_session")
public class VideoSessionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String sessionId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resume_id")
    private ResumeEntity resume;

    @Column(name = "resume_text", columnDefinition = "TEXT")
    private String resumeText;

    @Column(name = "direction", length = 32)
    private String direction;

    @Column(name = "question_count")
    private Integer questionCount;

    @Column(name = "current_question_index")
    private Integer currentQuestionIndex;

    @Enumerated(EnumType.STRING)
    @Column(length = 32)
    private VideoSessionStatus status;

    @Column(name = "video_url", length = 512)
    private String videoUrl;

    @Column(name = "total_duration")
    private Integer totalDuration;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    /** 评估结果JSON */
    @Column(name = "evaluation_result", columnDefinition = "TEXT")
    private String evaluationResult;

    /** 评估状态 */
    @Enumerated(EnumType.STRING)
    @Column(name = "evaluation_status", length = 32)
    private EvaluationStatus evaluationStatus;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public enum EvaluationStatus {
        PENDING,      // 待评估
        EVALUATING,   // 评估中
        COMPLETED,     // 已完成
        FAILED        // 评估失败
    }

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public enum VideoSessionStatus {
        CREATED,
        IN_PROGRESS,
        INTERRUPTED,
        COMPLETED,
        EVALUATED
    }
}
