import { useRef, useState, useCallback, useEffect } from 'react';

interface UseCameraOptions {
  width?: number;
  height?: number;
  facingMode?: 'user' | 'environment';
}

interface UseCameraReturn {
  videoRef: React.RefObject<HTMLVideoElement>;
  isActive: boolean;
  error: string | null;
  startCamera: () => Promise<void>;
  stopCamera: () => void;
  getAudioStream: () => MediaStream | null;
}

/**
 * 摄像头管理Hook
 * 提供摄像头开启/关闭功能，同时获取音频权限供语音录制使用
 */
export function useCamera(options: UseCameraOptions = {}): UseCameraReturn {
  const {
    width = 640,
    height = 480,
    facingMode = 'user'
  } = options;

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 绑定摄像头流到 video 元素
  const bindStreamToVideo = useCallback(() => {
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.muted = true;
      videoRef.current.play().catch(err => {
        console.warn('[useCamera] 自动播放失败:', err);
      });
      console.log('[useCamera] 摄像头流已绑定到 video 元素');
    }
  }, []);

  // 当 videoRef 变化时重新绑定 stream
  useEffect(() => {
    if (streamRef.current && videoRef.current) {
      bindStreamToVideo();
    }
  }, [isActive, bindStreamToVideo]);

  // 获取音频流（供语音录制使用）
  const getAudioStream = useCallback((): MediaStream | null => {
    return audioStreamRef.current;
  }, []);

  // 开启摄像头（同时获取音频权限）
  const startCamera = useCallback(async () => {
    try {
      setError(null);

      // 检查浏览器支持
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('您的浏览器不支持摄像头功能，请使用最新版本的Chrome、Firefox或Edge浏览器');
      }

      console.log('[useCamera] 开始请求摄像头和麦克风权限...');

      // 同时请求视频和音频
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: width },
          height: { ideal: height },
          facingMode
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000,
          channelCount: 1
        }
      });

      console.log('[useCamera] 权限获取成功');
      console.log('[useCamera] 视频轨道数量:', stream.getVideoTracks().length);
      console.log('[useCamera] 音频轨道数量:', stream.getAudioTracks().length);

      // 分离视频和音频流
      const videoTrack = stream.getVideoTracks()[0];
      const audioTrack = stream.getAudioTracks()[0];

      if (videoTrack) {
        // 创建只有视频的流
        streamRef.current = new MediaStream([videoTrack]);
      }

      if (audioTrack) {
        // 创建只有音频的流，供语音录制使用
        audioStreamRef.current = new MediaStream([audioTrack]);
        console.log('[useCamera] 音频流已准备');
      }

      setIsActive(true);
      
      // 绑定到 video 元素
      bindStreamToVideo();
      
      console.log('[useCamera] 摄像头启动成功');
    } catch (err) {
      console.error('[useCamera] 摄像头启动失败:', err);
      
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setError('摄像头/麦克风权限被拒绝，请在浏览器设置中允许访问');
        } else if (err.name === 'NotFoundError') {
          setError('未检测到摄像头/麦克风设备，请确认设备已连接');
        } else if (err.name === 'NotReadableError') {
          setError('摄像头/麦克风被其他应用占用，请关闭其他使用该设备的程序');
        } else {
          setError(err.message || '摄像头启动失败');
        }
      } else {
        setError('摄像头启动失败');
      }
      
      setIsActive(false);
    }
  }, [width, height, facingMode, bindStreamToVideo]);

  // 关闭摄像头
  const stopCamera = useCallback(() => {
    // 停止视频流
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // 停止音频流
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach(track => track.stop());
      audioStreamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsActive(false);
    console.log('[useCamera] 摄像头和麦克风已关闭');
  }, []);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    isActive,
    error,
    startCamera,
    stopCamera,
    getAudioStream
  };
}
