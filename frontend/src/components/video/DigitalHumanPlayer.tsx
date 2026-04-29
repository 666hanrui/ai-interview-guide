/**
 * 数字人视频播放器组件
 *
 * 功能：
 * - 播放数字人面试视频
 * - 视频加载失败时自动降级到静态图片
 * - 支持播放状态回调（开始、进行中、结束）
 * - 支持静音/取消静音切换
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { getVideoPath, getVideoConfig } from '../../config/interview-video-config';
import type { InterviewDirection } from '../types/interview';

interface DigitalHumanPlayerProps {
  /** 面试方向 */
  direction: InterviewDirection;
  /** 当前题目类型 */
  questionType: string;
  /** 是否自动播放 */
  autoPlay?: boolean;
  /** 播放速度 */
  playbackRate?: number;
  /** 是否显示控制条 */
  showControls?: boolean;
  /** 是否静音 */
  muted?: boolean;
  /** 播放开始回调 */
  onPlay?: () => void;
  /** 播放暂停回调 */
  onPause?: () => void;
  /** 播放结束回调 */
  onEnded?: () => void;
  /** 播放进度回调 (0-1) */
  onProgress?: (progress: number) => void;
  /** 视频加载失败回调 */
  onError?: (error: Error) => void;
  /** 自定义样式类名 */
  className?: string;
}

type PlayerState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export function DigitalHumanPlayer({
  direction,
  questionType,
  autoPlay = false,
  playbackRate = 1,
  showControls = false,
  muted = false,
  onPlay,
  onPause,
  onEnded,
  onProgress,
  onError,
  className = '',
}: DigitalHumanPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<PlayerState>('idle');
  const [currentVideoSrc, setCurrentVideoSrc] = useState<string>('');
  const [fallbackImage, setFallbackImage] = useState<string>('');
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(muted);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);

  // 获取视频和降级图片路径
  useEffect(() => {
    const videoPath = getVideoPath(direction, questionType);
    setCurrentVideoSrc(videoPath);

    // 静态图片降级路径（从现有静态图获取）
    const staticImagePath = `/interviewer/${direction.toLowerCase()}.svg`;
    setFallbackImage(staticImagePath);

    // 重置状态
    setState('idle');
    setProgress(0);
    setDuration(0);
    setIsVideoLoaded(false);
  }, [direction, questionType]);

  // 处理视频加载成功
  const handleLoadedMetadata = useCallback(() => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      setIsVideoLoaded(true);
      setState('idle');
    }
  }, []);

  // 处理视频播放开始
  const handlePlay = useCallback(() => {
    setState('playing');
    onPlay?.();
  }, [onPlay]);

  // 处理视频暂停
  const handlePause = useCallback(() => {
    setState('paused');
    onPause?.();
  }, [onPause]);

  // 处理视频结束
  const handleEnded = useCallback(() => {
    setState('idle');
    setProgress(1);
    onEnded?.();
  }, [onEnded]);

  // 处理视频时间更新
  const handleTimeUpdate = useCallback(() => {
    if (videoRef.current && duration > 0) {
      const currentProgress = videoRef.current.currentTime / duration;
      setProgress(currentProgress);
      onProgress?.(currentProgress);
    }
  }, [duration, onProgress]);

  // 处理视频加载错误
  const handleError = useCallback(() => {
    console.warn(`视频加载失败: ${currentVideoSrc}，降级到静态图片`);
    setState('error');
    onError?.(new Error(`视频加载失败: ${currentVideoSrc}`));
  }, [currentVideoSrc, onError]);

  // 自动播放
  useEffect(() => {
    if (autoPlay && isVideoLoaded && videoRef.current) {
      videoRef.current.play().catch((err) => {
        console.warn('自动播放失败:', err);
        setState('error');
      });
    }
  }, [autoPlay, isVideoLoaded]);

  // 设置播放速度
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // 设置静音
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // 播放控制
  const play = useCallback(() => {
    if (videoRef.current && isVideoLoaded) {
      videoRef.current.play().catch((err) => {
        console.warn('播放失败:', err);
        setState('error');
      });
    }
  }, [isVideoLoaded]);

  const pause = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
  }, []);

  const togglePlay = useCallback(() => {
    if (state === 'playing') {
      pause();
    } else {
      play();
    }
  }, [state, play, pause]);

  // 静音控制
  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  // 音量控制
  const handleVolumeChange = useCallback((newVolume: number) => {
    setVolume(newVolume);
    if (videoRef.current) {
      videoRef.current.volume = newVolume;
    }
    if (newVolume === 0) {
      setIsMuted(true);
    } else {
      setIsMuted(false);
    }
  }, []);

  // 进度跳转
  const seekTo = useCallback(
    (time: number) => {
      if (videoRef.current) {
        videoRef.current.currentTime = time;
      }
    },
    []
  );

  const seekToProgress = useCallback(
    (newProgress: number) => {
      if (videoRef.current && duration > 0) {
        videoRef.current.currentTime = newProgress * duration;
      }
    },
    [duration]
  );

  // 获取当前时间
  const getCurrentTime = useCallback(() => {
    return videoRef.current?.currentTime || 0;
  }, []);

  // 判断是否显示静态图片（错误或未加载）
  const showStaticImage = state === 'error' || !isVideoLoaded;

  // 格式化时间显示
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const currentTime = videoRef.current?.currentTime || 0;

  return (
    <div className={`digital-human-player ${className}`}>
      {/* 视频/图片容器 */}
      <div className="dhp-container">
        {/* 视频元素 */}
        <video
          ref={videoRef}
          key={currentVideoSrc}
          src={currentVideoSrc}
          className={`dhp-video ${showStaticImage ? 'dhp-hidden' : ''}`}
          muted={isMuted}
          playsInline
          preload="metadata"
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={handlePlay}
          onPause={handlePause}
          onEnded={handleEnded}
          onTimeUpdate={handleTimeUpdate}
          onError={handleError}
        />

        {/* 静态图片降级 */}
        {showStaticImage && (
          <div className="dhp-fallback">
            <img src={fallbackImage} alt="面试官" className="dhp-fallback-image" />
            {state === 'loading' && (
              <div className="dhp-loading">
                <div className="dhp-spinner"></div>
              </div>
            )}
            {state === 'error' && (
              <div className="dhp-error-overlay">
                <span>视频加载失败</span>
              </div>
            )}
          </div>
        )}

        {/* 加载中状态 */}
        {!showStaticImage && state === 'idle' && !autoPlay && (
          <div className="dhp-ready-overlay" onClick={play}>
            <button className="dhp-play-button" type="button">
              <svg viewBox="0 0 24 24" fill="currentColor" width="48" height="48">
                <path d="M8 5v14l11-7z" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* 控制条 */}
      {showControls && !showStaticImage && (
        <div className="dhp-controls">
          {/* 播放/暂停 */}
          <button
            type="button"
            className="dhp-btn dhp-btn-play"
            onClick={togglePlay}
            aria-label={state === 'playing' ? '暂停' : '播放'}
          >
            {state === 'playing' ? (
              <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>

          {/* 进度条 */}
          <div className="dhp-progress-container" onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const clickProgress = (e.clientX - rect.left) / rect.width;
            seekToProgress(clickProgress);
          }}>
            <div className="dhp-progress-bar">
              <div
                className="dhp-progress-fill"
                style={{ width: `${progress * 100}%` }}
              />
              <div
                className="dhp-progress-handle"
                style={{ left: `${progress * 100}%` }}
              />
            </div>
          </div>

          {/* 时间显示 */}
          <span className="dhp-time">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          {/* 音量控制 */}
          <button
            type="button"
            className="dhp-btn dhp-btn-mute"
            onClick={toggleMute}
            aria-label={isMuted ? '取消静音' : '静音'}
          >
            {isMuted || volume === 0 ? (
              <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
              </svg>
            )}
          </button>
        </div>
      )}

      {/* 样式 */}
      <style>{`
        .digital-human-player {
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100%;
          background: #1a1a2e;
          border-radius: 12px;
          overflow: hidden;
        }

        .dhp-container {
          position: relative;
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
        }

        .dhp-video {
          width: 100%;
          height: 100%;
          object-fit: contain;
          background: #1a1a2e;
        }

        .dhp-video.dhp-hidden {
          display: none;
        }

        .dhp-fallback {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .dhp-fallback-image {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
        }

        .dhp-loading {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(26, 26, 46, 0.8);
        }

        .dhp-spinner {
          width: 40px;
          height: 40px;
          border: 3px solid rgba(255, 255, 255, 0.1);
          border-top-color: #00d9ff;
          border-radius: 50%;
          animation: dhp-spin 1s linear infinite;
        }

        @keyframes dhp-spin {
          to { transform: rotate(360deg); }
        }

        .dhp-error-overlay {
          position: absolute;
          bottom: 16px;
          left: 50%;
          transform: translateX(-50%);
          padding: 8px 16px;
          background: rgba(255, 87, 87, 0.9);
          color: white;
          font-size: 12px;
          border-radius: 20px;
        }

        .dhp-ready-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .dhp-play-button {
          width: 80px;
          height: 80px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0, 217, 255, 0.2);
          border: 2px solid #00d9ff;
          border-radius: 50%;
          color: #00d9ff;
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .dhp-play-button:hover {
          background: rgba(0, 217, 255, 0.3);
          transform: scale(1.1);
        }

        .dhp-controls {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          background: rgba(0, 0, 0, 0.6);
        }

        .dhp-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          padding: 0;
          background: transparent;
          border: none;
          color: white;
          cursor: pointer;
          border-radius: 4px;
          transition: background 0.2s;
        }

        .dhp-btn:hover {
          background: rgba(255, 255, 255, 0.1);
        }

        .dhp-progress-container {
          flex: 1;
          height: 24px;
          display: flex;
          align-items: center;
          cursor: pointer;
        }

        .dhp-progress-bar {
          position: relative;
          width: 100%;
          height: 4px;
          background: rgba(255, 255, 255, 0.2);
          border-radius: 2px;
        }

        .dhp-progress-fill {
          height: 100%;
          background: #00d9ff;
          border-radius: 2px;
          transition: width 0.1s linear;
        }

        .dhp-progress-handle {
          position: absolute;
          top: 50%;
          transform: translate(-50%, -50%);
          width: 12px;
          height: 12px;
          background: #00d9ff;
          border-radius: 50%;
          box-shadow: 0 0 4px rgba(0, 217, 255, 0.5);
        }

        .dhp-time {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.7);
          min-width: 80px;
          text-align: center;
        }
      `}</style>
    </div>
  );
}

/**
 * 数字人播放器预制组件（用于面试开始/结束等固定场景）
 */
interface DigitalHumanStaticPlayerProps {
  /** 预制场景类型 */
  scenario: 'opening' | 'transition' | 'closing';
  /** 面试方向 */
  direction: InterviewDirection;
  /** 是否自动播放 */
  autoPlay?: boolean;
  /** 播放结束回调 */
  onEnded?: () => void;
  /** 自定义样式类名 */
  className?: string;
}

export function DigitalHumanStaticPlayer({
  scenario,
  direction,
  autoPlay = true,
  onEnded,
  className = '',
}: DigitalHumanStaticPlayerProps) {
  // 预制场景目前使用静态图片，后续可扩展为视频
  const scenarioImageMap: Record<string, string> = {
    opening: `/interviewer/${direction.toLowerCase()}.svg`,
    transition: `/interviewer/${direction.toLowerCase()}.svg`,
    closing: `/interviewer/${direction.toLowerCase()}.svg`,
  };

  const scenarioTextMap: Record<string, string> = {
    opening: '开场',
    transition: '过渡',
    closing: '结束',
  };

  return (
    <div className={`digital-human-static-player ${className}`}>
      <div className="dhsp-container">
        <img
          src={scenarioImageMap[scenario]}
          alt={`面试官-${scenarioTextMap[scenario]}`}
          className="dhsp-image"
        />
      </div>
      <style>{`
        .digital-human-static-player {
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100%;
          background: #1a1a2e;
          border-radius: 12px;
          overflow: hidden;
        }

        .dhsp-container {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
        }

        .dhsp-image {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
        }
      `}</style>
    </div>
  );
}

// 导出类型
export type { PlayerState };
