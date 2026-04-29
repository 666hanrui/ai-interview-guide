package interview.guide.modules.video.repository;

import interview.guide.modules.video.model.VideoSessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * 视频面试会话 Repository
 */
@Repository
public interface VideoSessionRepository extends JpaRepository<VideoSessionEntity, Long> {

    Optional<VideoSessionEntity> findBySessionId(String sessionId);

    @Query("SELECT v FROM VideoSessionEntity v WHERE v.resume.id = :resumeId AND v.status IN ('CREATED', 'IN_PROGRESS') ORDER BY v.createdAt DESC")
    Optional<VideoSessionEntity> findUnfinishedByResumeId(@Param("resumeId") Long resumeId);

    void deleteBySessionId(String sessionId);
}
