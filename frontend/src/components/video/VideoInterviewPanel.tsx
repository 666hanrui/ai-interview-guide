import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, Square, Play, Video, VideoOff, PhoneOff, Volume2, VolumeX, Camera, SkipForward, Loader } from 'lucide-react';
import { VoiceInterviewWebSocket, type AsrResult } from '../../api/voiceInterviewWs';
import { RealtimeAudioRecorder } from '../../utils/realtimeAudioRecorder';
import { voiceApi } from '../../api/voice';
import { videoInterviewApi } from '../../api/videoInterview';
import { DigitalHumanPlayer } from './DigitalHumanPlayer';
import type { InterviewDirection, QuestionType } from '../../types/interview';
import type { VideoQuestion } from '../../api/videoInterview';

// 面试状态
type InterviewState =
  | 'camera_setup'     // 摄像头设置阶段
  | 'idle'             // 空闲
  | 'speaking'         // 面试官播报中
  | 'listening'        // 等待用户回答
  | 'processing'       // 处理答案中
  | 'ended';           // 结束

interface VideoInterviewPanelProps {
  question: string;
  questionIndex: number;
  totalQuestions: number;
  sessionId: string;  // 视频面试会话ID
  direction?: InterviewDirection;
  questionType?: QuestionType;  // 当前题目类型，用于数字人视频选择
  onAnswer?: (answer: string) => Promise<void>;  // 可选，兼容旧接口
  onNextQuestion?: (nextQuestion: VideoQuestion) => void;  // 内部处理时跳到下一题
  onComplete?: () => void;
}

/**
 * 视频面试面板组件
 * 求职者开启摄像头，面试官使用静态图片+语音播报
 */
export default function VideoInterviewPanel({
  question,
  questionIndex,
  totalQuestions,
  sessionId,
  direction,
  questionType,
  onAnswer,
  onNextQuestion,
  onComplete,
}: VideoInterviewPanelProps) {
  // 状态
  const [state, setState] = useState<InterviewState>('camera_setup');
  const [recognizedText, setRecognizedText] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [isFollowUp, setIsFollowUp] = useState(false);  // 是否处于追问状态
  const [currentFollowUpIndex, setCurrentFollowUpIndex] = useState(-1);  // 当前追问所属的问题索引
  const [submitClickCount, setSubmitClickCount] = useState(0);  // 提交按钮点击计数
  const [lastSubmitClick, setLastSubmitClick] = useState(0);  // 最近一次点击时间戳

  // Refs
  const wsRef = useRef<VoiceInterviewWebSocket | null>(null);
  const recorderRef = useRef<RealtimeAudioRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const finalTextRef = useRef<string>('');
  const lastQuestionRef = useRef<string>('');
  const isSpeakingRef = useRef<boolean>(false);
  const speakingTimeoutRef = useRef<number | null>(null);
  
  // 摄像头相关 refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // 面试官图片配置
  const interviewerImages: Record<InterviewDirection, string> = {
    BACKEND: '/interviewer/backend.svg',
    FRONTEND: '/interviewer/frontend.svg',
    TESTING: '/interviewer/testing.svg',
    DEVOPS: '/interviewer/devops.svg',
    AI: '/interviewer/ai.svg',
    DATA: '/interviewer/data.svg',
    MOBILE: '/interviewer/mobile.svg',
  };

  const currentInterviewerImage = direction ? interviewerImages[direction] : '/interviewer/default.svg';

  // 绑定摄像头流到 video 元素
  const bindStreamToVideo = useCallback(() => {
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.muted = true;
      videoRef.current.play().catch(err => {
        console.warn('[VideoInterview] 自动播放失败:', err);
      });
      console.log('[VideoInterview] 摄像头流已绑定到 video 元素');
    }
  }, []);

  // 当状态变化或组件重新渲染时，重新绑定摄像头流
  useEffect(() => {
    if (streamRef.current && videoRef.current) {
      bindStreamToVideo();
    }
  }, [state, cameraActive, bindStreamToVideo]);

  // 切换到下一题时，清空声纹识别文本
  useEffect(() => {
    setRecognizedText('');
    finalTextRef.current = '';
  }, [questionIndex]);

  // 开启摄像头（同时获取音频权限）
  const startCamera = useCallback(async () => {
    try {
      setCameraError(null);

      // 检查浏览器支持
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('您的浏览器不支持摄像头功能，请使用最新版本的Chrome、Firefox或Edge浏览器');
      }

      console.log('[VideoInterview] 开始请求摄像头和麦克风权限...');

      // 同时请求视频和音频
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000,
          channelCount: 1
        }
      });

      console.log('[VideoInterview] 权限获取成功');
      console.log('[VideoInterview] 视频轨道数量:', stream.getVideoTracks().length);
      console.log('[VideoInterview] 音频轨道数量:', stream.getAudioTracks().length);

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
        console.log('[VideoInterview] 音频流已准备');
      }

      setCameraActive(true);
      
      // 绑定到 video 元素
      bindStreamToVideo();
      
      console.log('[VideoInterview] 摄像头启动成功');
    } catch (err) {
      console.error('[VideoInterview] 摄像头启动失败:', err);
      
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setCameraError('摄像头/麦克风权限被拒绝，请在浏览器设置中允许访问');
        } else if (err.name === 'NotFoundError') {
          setCameraError('未检测到摄像头/麦克风设备，请确认设备已连接');
        } else if (err.name === 'NotReadableError') {
          setCameraError('摄像头/麦克风被其他应用占用，请关闭其他使用该设备的程序');
        } else {
          setCameraError(err.message || '摄像头启动失败');
        }
      } else {
        setCameraError('摄像头启动失败');
      }
      
      setCameraActive(false);
    }
  }, [bindStreamToVideo]);

  // 关闭摄像头
  const stopCamera = useCallback(() => {
    // 停止视频录制器
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
      recordedChunksRef.current = [];
      setIsRecording(false);
    }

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

    setCameraActive(false);
    console.log('[VideoInterview] 摄像头和麦克风已关闭');
  }, []);

  // 开始视频录制
  const startVideoRecording = useCallback(() => {
    if (!streamRef.current || mediaRecorderRef.current) {
      console.log('[VideoInterview] 无法开始视频录制：stream不存在或已有录制器');
      return;
    }

    try {
      // 清除之前的录制数据
      recordedChunksRef.current = [];

      // 选择合适的 MIME 类型
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : 'video/mp4';

      const mediaRecorder = new MediaRecorder(streamRef.current, {
        mimeType,
      });

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start(1000); // 每秒收集数据
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
      console.log('[VideoInterview] 视频录制已开始，MIME类型:', mimeType);
    } catch (err) {
      console.error('[VideoInterview] 视频录制启动失败:', err);
    }
  }, []);

  // 停止视频录制并返回 Blob
  const stopVideoRecording = useCallback((): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const mediaRecorder = mediaRecorderRef.current;
      if (!mediaRecorder) {
        console.log('[VideoInterview] 没有活动的视频录制器');
        resolve(null);
        return;
      }

      mediaRecorder.onstop = () => {
        const chunks = recordedChunksRef.current;
        if (chunks.length === 0) {
          console.log('[VideoInterview] 没有录制数据');
          resolve(null);
          return;
        }

        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || 'video/webm' });
        setRecordedBlob(blob);
        console.log('[VideoInterview] 视频录制已停止，Blob大小:', blob.size, '字节');
        resolve(blob);
      };

      mediaRecorder.stop();
      mediaRecorderRef.current = null;
      recordedChunksRef.current = [];
      setIsRecording(false);
    });
  }, []);

  // 上传视频
  const uploadVideo = useCallback(async (blob: Blob): Promise<boolean> => {
    if (!blob || blob.size === 0) {
      console.log('[VideoInterview] 没有视频数据可上传');
      return false;
    }

    try {
      const file = new File([blob], 'interview.webm', { type: blob.type || 'video/webm' });
      await videoInterviewApi.uploadVideo(sessionId, file);
      console.log('[VideoInterview] 视频上传成功');
      return true;
    } catch (err) {
      console.error('[VideoInterview] 视频上传失败:', err);
      return false;
    }
  }, [sessionId]);

  // 开始听取用户回答
  const startListening = useCallback(async () => {
    setState('listening');
    setRecognizedText('');
    finalTextRef.current = '';
    setError(null);
    setElapsedTime(0);

    console.log('[VideoInterview] 开始听取回答...');

    // 开始视频录制
    startVideoRecording();

    try {
      // 创建WebSocket连接
      const ws = new VoiceInterviewWebSocket({
        onConnected: () => {
          console.log('[VideoInterview] 讯飞服务已连接');
        },
        onAsrResult: (result: AsrResult) => {
          console.log('[VideoInterview] ASR结果:', result);
          if (result.isFinal) {
            // 确定性结果：追加到已确认文本
            finalTextRef.current += result.text;
            setRecognizedText(finalTextRef.current);
          } else {
            // 中间结果：讯飞返回的是当前句子完整内容，直接显示
            setRecognizedText(result.text);
          }
        },
        onError: (errorMsg) => {
          console.error('[VideoInterview] 语音识别错误:', errorMsg);
          setError(errorMsg);
        },
        onComplete: () => {
          console.log('[VideoInterview] 语音识别完成');
        }
      });

      wsRef.current = ws;
      console.log('[VideoInterview] 正在连接WebSocket...');
      await ws.connect();
      console.log('[VideoInterview] WebSocket连接成功');

      // 创建音频录制器
      const recorder = new RealtimeAudioRecorder({
        onAudioData: (data) => {
          const isReady = ws.isReady();
          console.log('[VideoInterview] 收到音频数据，大小:', data.byteLength, '字节, WebSocket就绪:', isReady);
          if (isReady) {
            ws.sendAudio(data);
          }
        },
        onError: (errorMsg) => {
          console.error('[VideoInterview] 音频录制错误:', errorMsg);
          setError(errorMsg);
        }
      });

      recorderRef.current = recorder;
      console.log('[VideoInterview] 正在启动音频录制...');
      
      // 如果摄像头已经开启并且有音频流，使用现有的音频流
      // 否则让 RealtimeAudioRecorder 自己请求麦克风权限
      if (audioStreamRef.current) {
        console.log('[VideoInterview] 使用摄像头提供的音频流，音频轨道数量:', audioStreamRef.current.getAudioTracks().length);
        await recorder.start(audioStreamRef.current);
      } else {
        console.log('[VideoInterview] 摄像头未开启，自己请求麦克风权限');
        await recorder.start();
      }
      
      console.log('[VideoInterview] 音频录制已启动，录音状态:', recorder.isActive());

      // 开始计时
      timerRef.current = window.setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);

    } catch (err) {
      console.error('[VideoInterview] 开始听取回答失败:', err);
      setError('无法开始语音识别: ' + (err instanceof Error ? err.message : String(err)));
      setState('idle');
    }
  }, []);

  // 停止听取用户回答
  const stopListening = useCallback(async () => {
    // 停止计时
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // 停止录制
    if (recorderRef.current) {
      recorderRef.current.stop();
      recorderRef.current = null;
    }

    // 停止视频录制
    await stopVideoRecording();

    // 结束WebSocket音频发送
    if (wsRef.current) {
      wsRef.current.endAudio();
      // 等待一小段时间让讯飞返回最终结果
      await new Promise(resolve => setTimeout(resolve, 500));
      wsRef.current.stop();
      wsRef.current = null;
    }

    // 停止可能正在播放的音频
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  }, []);

  // 面试官播报问题
  const speakQuestion = useCallback(async (text: string) => {
    // 防止重复调用
    if (isSpeakingRef.current) {
      console.log('[VideoInterview] 正在播报中，跳过重复调用');
      return;
    }

    if (isMuted) {
      // 如果静音，直接开始听取
      startListening();
      return;
    }

    isSpeakingRef.current = true;
    setState('speaking');
    setError(null);

    try {
      const response = await voiceApi.textToSpeech(text);

      const binaryString = atob(response.audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const blob = new Blob([bytes], { type: 'audio/mp3' });
      const audioUrl = URL.createObjectURL(blob);

      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        if (isSpeakingRef.current) {
          isSpeakingRef.current = false;
          startListening();
        }
      };

      audio.onerror = () => {
        URL.revokeObjectURL(audioUrl);
        console.error('[VideoInterview] 音频播放失败');
        if (isSpeakingRef.current) {
          isSpeakingRef.current = false;
          setError('语音播报失败');
          startListening();
        }
      };

      try {
        await audio.play();
      } catch (playErr) {
        console.error('[VideoInterview] audio.play() 失败:', playErr);
        URL.revokeObjectURL(audioUrl);
        if (isSpeakingRef.current) {
          isSpeakingRef.current = false;
          setError('语音播报失败');
          startListening();
        }
      }
    } catch (err) {
      console.error('语音播报失败:', err);
      isSpeakingRef.current = false;
      setError('语音播报失败');
      startListening();
    }
  }, [isMuted, startListening]);

  // 提交答案
  const submitAnswer = useCallback(async () => {
    console.log('[VideoPanel] submitAnswer called, state:', state, 'hasOnAnswer:', typeof onAnswer);
    const answer = recognizedText.trim();
    if (!answer) {
      setError('请先回答问题');
      return;
    }

    setState('processing');
    setError(null);

    try {
      await stopListening();

      const targetQuestionIndex = isFollowUp ? currentFollowUpIndex : questionIndex;

      // 内部处理答案提交 - 不调用 onAnswer，避免自动推进流程
      console.log('[VideoPanel] Submitting answer internally, targetIndex:', targetQuestionIndex);
      setError('正在提交答案...');
      const response = await videoInterviewApi.submitAnswer({
        sessionId,
        questionIndex: targetQuestionIndex,
        voiceText: answer,
        voiceDuration: elapsedTime,
      });
      console.log('[VideoPanel] submitAnswer response:', JSON.stringify(response));

      // 清空已识别的文本
      setRecognizedText('');
      finalTextRef.current = '';

      // 提交完成，回到 idle 状态，不自动推进流程
      setState('idle');
      setError('答案已保存');
    } catch (err) {
      console.error('[VideoPanel] Submit failed:', err);
      setError('提交答案失败，请重试');
      setState('idle');
    }
  }, [recognizedText, sessionId, questionIndex, elapsedTime, stopListening, isFollowUp, currentFollowUpIndex]);

  // 停止录音并提交（即使没有识别到文字也允许停止）
  const stopListeningAndSubmit = useCallback(async () => {
    console.log('[VideoPanel] stopListeningAndSubmit CLICKED', {
      state,
      hasOnAnswer: typeof onAnswer === 'function',
      recognizedTextLength: recognizedText.length
    });

    // 立即切换状态，让用户看到反馈
    setState('processing');

    try {
      await stopListening();
      console.log('[VideoPanel] stopListening completed');
    } catch (err) {
      console.error('[VideoPanel] stopListening failed:', err);
    }

    const answer = recognizedText.trim();
    console.log('[VideoPanel] answer length:', answer.length);
    if (!answer) {
      // 如果没有识别到文字，回到 idle 状态让用户重试
      setError('未检测到语音，请重新回答');
      setState('idle');
      return;
    }

    setState('processing');
    setError(null);

    try {
      const targetQuestionIndex = isFollowUp ? currentFollowUpIndex : questionIndex;
      console.log('[VideoPanel] Submitting, targetQuestionIndex:', targetQuestionIndex, 'isFollowUp:', isFollowUp);

      // 始终调用 videoInterviewApi.submitAnswer 保存答案
      const response = await videoInterviewApi.submitAnswer({
        sessionId,
        questionIndex: targetQuestionIndex,
        voiceText: answer,
        voiceDuration: elapsedTime,
      });
      console.log('[VideoPanel] submitAnswer response:', JSON.stringify(response));

      // 如果 onAnswer 存在，调用它只做 UI 更新（不重复保存）
      if (onAnswer) {
        console.log('[VideoPanel] Calling onAnswer for UI update');
        await onAnswer(answer);
      }

      console.log('[VideoPanel] stopListeningAndSubmit completed, setting state to idle');
      setState('idle');
    } catch (err) {
      console.error('[VideoPanel] stopListeningAndSubmit failed:', err);
      setError('提交答案失败，请重试');
      setState('idle');
    }
  }, [recognizedText, sessionId, questionIndex, elapsedTime, stopListening, onAnswer, isFollowUp, currentFollowUpIndex]);

  // 切换静音
  const toggleMute = useCallback(() => {
    setIsMuted(prev => !prev);
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
    }
  }, [isMuted]);

  // 结束面试
  const endInterview = useCallback(async () => {
    await stopListening();

    // 上传视频（如果存在录制数据）
    if (recordedBlob && recordedBlob.size > 0) {
      try {
        await uploadVideo(recordedBlob);
      } catch (err) {
        console.error('[VideoInterview] 面试结束视频上传失败:', err);
      }
    }

    stopCamera();
    onComplete?.();
  }, [stopListening, recordedBlob, uploadVideo, stopCamera, onComplete]);

  // 完成摄像头设置，开始面试
  const handleCameraReady = useCallback(() => {
    setState('idle');
  }, []);

  // 跳过摄像头设置
  const handleSkipCamera = useCallback(() => {
    setState('idle');
  }, []);

  // 当问题变化时，自动播报（防止重复调用）
  useEffect(() => {
    if (question && question !== lastQuestionRef.current && state !== 'camera_setup') {
      lastQuestionRef.current = question;
      speakQuestion(question);
    }

    // 注意：不要在这里调用 stopListening()，因为 state 变化时会触发清理函数
    // 只在组件卸载时清理
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      isSpeakingRef.current = false;
    };
  }, [question, state]);

  // 安全兜底：如果 speaking 状态持续超过20秒，自动切换到 listening
  // 防止视频/音频错误导致永远卡在 speaking 状态
  useEffect(() => {
    if (state === 'speaking') {
      speakingTimeoutRef.current = window.setTimeout(() => {
        console.warn('[VideoPanel] Speaking超时（20秒），强制切换到 listening');
        setState('listening');
      }, 20000);
    } else {
      if (speakingTimeoutRef.current) {
        clearTimeout(speakingTimeoutRef.current);
        speakingTimeoutRef.current = null;
      }
    }
    return () => {
      if (speakingTimeoutRef.current) {
        clearTimeout(speakingTimeoutRef.current);
        speakingTimeoutRef.current = null;
      }
    };
  }, [state]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      stopListening();
      stopCamera();
    };
  }, []);

  // 格式化时间
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 进度
  const progress = ((questionIndex + 1) / totalQuestions) * 100;

  // 渲染摄像头设置阶段
  const renderCameraSetup = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center max-w-md"
      >
        <div className="w-24 h-24 bg-gradient-to-br from-primary-100 to-primary-200 dark:from-primary-900/50 dark:to-primary-800/50 rounded-full flex items-center justify-center mb-6 mx-auto shadow-lg">
          <Camera className="w-12 h-12 text-primary-600 dark:text-primary-400" />
        </div>
        <h3 className="text-2xl font-bold text-slate-800 dark:text-slate-200 mb-3">
          视频面试准备
        </h3>
        <p className="text-slate-600 dark:text-slate-400 mb-8">
          请开启摄像头，面试官将通过视频与您进行交流
        </p>

        {/* 摄像头预览 */}
        <div className="relative bg-slate-900 rounded-xl overflow-hidden mb-6 aspect-video shadow-xl">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${!cameraActive ? 'hidden' : ''}`}
            style={{ transform: 'scaleX(-1)' }}
          />
          {!cameraActive && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <VideoOff className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-500 text-sm">摄像头未开启</p>
              </div>
            </div>
          )}
          {cameraActive && (
            <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded-lg text-white text-xs font-medium">
              我的画面
            </div>
          )}
        </div>

        {/* 摄像头错误提示 */}
        {cameraError && (
          <div className="mb-6 px-4 py-3 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-xl text-sm font-medium border border-red-200 dark:border-red-800">
            {cameraError}
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex gap-4 justify-center">
          {!cameraActive ? (
            <motion.button
              onClick={startCamera}
              className="flex items-center gap-2 px-8 py-3.5 bg-primary-500 text-white rounded-xl font-semibold hover:bg-primary-600 transition-all duration-200 shadow-lg shadow-primary-500/25 hover:shadow-xl hover:shadow-primary-500/30"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Video className="w-5 h-5" />
              开启摄像头
            </motion.button>
          ) : (
            <motion.button
              onClick={handleCameraReady}
              className="flex items-center gap-2 px-8 py-3.5 bg-green-500 text-white rounded-xl font-semibold hover:bg-green-600 transition-all duration-200 shadow-lg shadow-green-500/25 hover:shadow-xl hover:shadow-green-500/30"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Play className="w-5 h-5" />
              开始面试
            </motion.button>
          )}
          <motion.button
            onClick={handleSkipCamera}
            className="flex items-center gap-2 px-6 py-3.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-semibold hover:bg-slate-200 dark:hover:bg-slate-600 transition-all duration-200"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            跳过
          </motion.button>
        </div>
      </motion.div>
    </div>
  );

  return (
    <div className="flex flex-col h-full max-w-6xl mx-auto p-6">
      {/* 进度条 */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 mb-6 shadow-lg border border-slate-100 dark:border-slate-700">
        <div className="flex items-center justify-between mb-3">
          <span className="text-base font-semibold text-slate-700 dark:text-slate-300">
            {isFollowUp ? (
              <span className="text-amber-600 dark:text-amber-400">追问中</span>
            ) : (
              <>第 {questionIndex + 1} 题 / 共 {totalQuestions} 题</>
            )}
          </span>
          <span className="text-sm text-slate-500 dark:text-slate-400 font-medium">
            {Math.round(progress)}%
          </span>
        </div>
        <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${isFollowUp ? 'bg-gradient-to-r from-amber-500 to-amber-600' : 'bg-gradient-to-r from-primary-500 to-primary-600'}`}
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* 主要内容区 */}
      <div className="flex-1 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-700 flex flex-col overflow-hidden">
        {/* 摄像头设置阶段 */}
        {state === 'camera_setup' ? (
          renderCameraSetup()
        ) : (
          <>
            {/* 视频区域 */}
            <div className="flex-1 grid grid-cols-2 gap-6 p-6 min-h-0">
              {/* 面试官区域 - 数字人视频 */}
              <div className="relative bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800 rounded-xl overflow-hidden shadow-lg">
                <DigitalHumanPlayer
                  direction={direction || 'BACKEND'}
                  questionType={questionType || 'BASIC'}
                  autoPlay={state === 'speaking'}
                  muted={false}
                  onPlay={() => {
                    console.log('[DigitalHuman] 视频开始播放');
                  }}
                  onEnded={() => {
                    console.log('[DigitalHuman] 视频播放结束');
                    // 视频播放结束后，如果还在 speaking 状态，切换到 listening
                    if (state === 'speaking') {
                      // 等待一小段时间确保音频也结束
                      setTimeout(() => {
                        setState('listening');
                      }, 500);
                    }
                  }}
                  onError={(err) => {
                    console.warn('[DigitalHuman] 视频播放失败:', err.message);
                    // 视频失败时，切换到 listening 状态继续面试流程
                    if (state === 'speaking') {
                      setTimeout(() => {
                        setState('listening');
                      }, 500);
                    }
                  }}
                />
                <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded-lg text-white text-sm font-medium">
                  AI面试官
                </div>
                {state === 'speaking' && (
                  <div className="absolute top-3 right-3 flex items-center gap-2 bg-green-500/90 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-lg">
                    <Volume2 className="w-4 h-4 text-white animate-pulse" />
                    <span className="text-white text-xs font-medium">正在提问</span>
                  </div>
                )}
              </div>

              {/* 求职者视频区域 */}
              <div className="relative bg-slate-900 rounded-xl overflow-hidden shadow-lg">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${!cameraActive ? 'hidden' : ''}`}
                  style={{ transform: 'scaleX(-1)' }}
                />
                {!cameraActive && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <VideoOff className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                      <p className="text-slate-500 text-sm">摄像头未开启</p>
                    </div>
                  </div>
                )}
                <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded-lg text-white text-sm font-medium">
                  我的画面
                </div>
                {state === 'listening' && (
                  <div className="absolute top-3 right-3 flex items-center gap-2 bg-red-500/90 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-lg">
                    <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                    <span className="text-white text-xs font-medium">录音中</span>
                  </div>
                )}
                {isRecording && (
                  <div className="absolute top-3 left-3 flex items-center gap-2 bg-red-600/90 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-lg">
                    <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                    <span className="text-white text-xs font-medium">录像中</span>
                  </div>
                )}
              </div>
            </div>

            {/* 问题显示区域 */}
            <div className="px-6 pb-6">
              <AnimatePresence mode="wait">
                {state === 'speaking' && (
                  <motion.div
                    key="speaking"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="bg-primary-50 dark:bg-primary-900/20 rounded-xl p-5 border border-primary-200 dark:border-primary-800 shadow-md"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 bg-gradient-to-br from-primary-100 to-primary-200 dark:from-primary-900/50 dark:to-primary-800/50 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm">
                        <Volume2 className="w-5 h-5 text-primary-600 dark:text-primary-400 animate-pulse" />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-primary-600 dark:text-primary-400 mb-2 font-medium">面试官正在提问</p>
                        <p className="text-slate-700 dark:text-slate-300 text-base leading-relaxed">{question}</p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {state === 'listening' && (
                  <motion.div
                    key="listening"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="bg-red-50 dark:bg-red-900/20 rounded-xl p-5 border border-red-200 dark:border-red-800 shadow-md"
                  >
                    <div className="flex items-start gap-4">
                      <div className="relative w-10 h-10 flex-shrink-0">
                        <motion.div
                          className="absolute inset-0 bg-red-400 rounded-full"
                          animate={{ scale: [1, 1.4, 1], opacity: [0.4, 0, 0.4] }}
                          transition={{ duration: 1.5, repeat: Infinity }}
                        />
                        <div className="relative w-10 h-10 bg-gradient-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center shadow-md">
                          <Mic className="w-5 h-5 text-white" />
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs text-red-600 dark:text-red-400 font-medium">请回答问题</p>
                          <p className="text-xs text-slate-500 font-medium tabular-nums">录音时长: {formatTime(elapsedTime)}</p>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words min-h-[48px] text-base leading-relaxed">
                          {recognizedText || <span className="text-slate-400 dark:text-slate-500 italic">等待您开始说话...</span>}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {state === 'processing' && (
                  <motion.div
                    key="processing"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-6 flex items-center gap-4 shadow-md"
                  >
                    <div className="w-8 h-8 border-3 border-primary-500 border-t-transparent rounded-full animate-spin" />
                    <p className="text-slate-700 dark:text-slate-300 font-medium">正在处理您的回答...</p>
                  </motion.div>
                )}

                {state === 'idle' && (
                  <motion.div
                    key="idle"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-5 shadow-md"
                  >
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-3 font-medium">当前问题</p>
                    <p className="text-slate-800 dark:text-slate-200 text-base leading-relaxed">{question}</p>
                    {recognizedText && (
                      <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-600">
                        <p className="text-sm text-slate-500 dark:text-slate-400 mb-2 font-medium">您的回答</p>
                        <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words text-base leading-relaxed">
                          {recognizedText}
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 错误提示 */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mx-6 mb-4 px-4 py-3 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-xl text-sm font-medium border border-red-200 dark:border-red-800 shadow-md"
              >
                {error}
              </motion.div>
            )}

            {/* 调试信息 */}
            <div className="mx-6 mb-4 px-4 py-2 bg-yellow-50 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400 rounded-xl text-xs font-mono border border-yellow-200 dark:border-yellow-800">
              state: {state} | hasOnAnswer: {typeof onAnswer === 'function' ? 'YES' : 'NO'} | text: {recognizedText.length}chars | clicks: {submitClickCount}{lastSubmitClick > 0 ? ` | last: ${new Date(lastSubmitClick).toLocaleTimeString()}` : ''}{error ? ` | ERR: ${error}` : ''}
            </div>

            {/* 控制按钮区 */}
            <div className="border-t border-slate-200 dark:border-slate-700 p-6 bg-slate-50/80 dark:bg-slate-800/50 backdrop-blur-sm">
              <div className="flex items-center justify-center gap-6">
                {/* 摄像头开关 */}
                <motion.button
                  onClick={cameraActive ? stopCamera : startCamera}
                  className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-200 ${
                    cameraActive
                      ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 shadow-md'
                      : 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 shadow-md'
                  }`}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.95 }}
                  title={cameraActive ? '关闭摄像头' : '开启摄像头'}
                >
                  {cameraActive ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
                </motion.button>

                {/* 静音按钮 */}
                <motion.button
                  onClick={toggleMute}
                  className="w-14 h-14 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 transition-all duration-200 shadow-md"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.95 }}
                  title={isMuted ? '取消静音' : '静音'}
                >
                  {isMuted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
                </motion.button>

                {/* 三个独立按钮 - 始终显示 */}
                <div className="flex items-center gap-3">
                  {/* 停止按钮 */}
                  <motion.button
                    onClick={() => {
                      console.log('[VideoPanel] STOP BUTTON CLICKED');
                      stopListeningAndSubmit().catch(err => {
                        console.error('[VideoPanel] stopListeningAndSubmit threw:', err);
                      });
                    }}
                    disabled={state === 'processing' || state === 'idle' || state === 'speaking'}
                    className="w-14 h-14 rounded-full bg-gradient-to-br from-red-500 to-red-600 flex items-center justify-center text-white shadow-lg shadow-red-500/30 hover:shadow-xl hover:shadow-red-500/40 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    title="停止录音"
                  >
                    <Square className="w-6 h-6" />
                  </motion.button>

                  {/* 提交答案按钮 */}
                  <motion.button
                    onClick={() => {
                      console.log('[VideoPanel] SUBMIT BUTTON CLICKED');
                      submitAnswer().catch(err => {
                        console.error('[VideoPanel] submitAnswer threw:', err);
                      });
                    }}
                    disabled={state === 'processing' || !recognizedText.trim()}
                    className="px-5 py-3 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white shadow-lg shadow-primary-500/30 hover:shadow-xl hover:shadow-primary-500/40 transition-all duration-200 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    title="提交当前答案"
                  >
                    <Play className="w-4 h-4 mr-2" />
                    提交答案
                  </motion.button>

                  {/* 下一题按钮 */}
                  <motion.button
                    onClick={async () => {
                      console.log('[VideoPanel] NEXT BUTTON CLICKED, state:', state);
                      if (state === 'processing') {
                        console.log('[VideoPanel] Already processing, returning');
                        return;
                      }

                      setState('processing');
                      setError(null);

                      try {
                        // 保存当前答案并获取下一题
                        const answer = recognizedText.trim();
                        const targetQuestionIndex = isFollowUp ? currentFollowUpIndex : questionIndex;
                        console.log('[VideoPanel] Submitting answer, targetIndex:', targetQuestionIndex);

                        const response = await videoInterviewApi.submitAnswer({
                          sessionId,
                          questionIndex: targetQuestionIndex,
                          voiceText: answer || '[跳过回答]',
                          voiceDuration: elapsedTime,
                        });
                        console.log('[VideoPanel] submitAnswer response:', JSON.stringify(response));

                        // 清空已识别的文本
                        setRecognizedText('');
                        finalTextRef.current = '';

                        // 检查是否有下一题
                        if (response.hasNext && response.nextQuestion) {
                          console.log('[VideoPanel] Has next question, notifying parent');
                          // 通知父组件进入下一题
                          if (onNextQuestion) {
                            lastQuestionRef.current = '';
                            onNextQuestion(response.nextQuestion);
                          }
                          // 延迟后自动开始录音
                          setState('idle');
                          setTimeout(() => {
                            console.log('[VideoPanel] Calling startListening');
                            startListening();
                          }, 800);
                        } else {
                          console.log('[VideoPanel] No more questions');
                          // 没有下一题了
                          setIsFollowUp(false);
                          setCurrentFollowUpIndex(-1);
                          setState('idle');
                          setError('已是最后一题，请点击"结束面试"结束面试');
                        }
                      } catch (err) {
                        console.error('[VideoPanel] Next button error:', err);
                        setError('操作失败: ' + (err instanceof Error ? err.message : '未知错误'));
                        setState('idle');
                      }
                    }}
                    disabled={state === 'processing'}
                    className="px-5 py-3 rounded-full bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center text-white shadow-lg shadow-amber-500/30 hover:shadow-xl hover:shadow-amber-500/40 transition-all duration-200 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    title="保存当前答案并进入下一题"
                  >
                    <SkipForward className="w-4 h-4 mr-2" />
                    下一题
                  </motion.button>
                </div>

                {/* 结束面试按钮 - 独立一行，完全分开 */}
                <div className="mt-4">
                  <motion.button
                    onClick={endInterview}
                    className="px-6 py-2.5 rounded-full bg-red-50 dark:bg-red-900/30 flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-all duration-200 text-sm font-medium border border-red-200 dark:border-red-800"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    title="结束面试"
                  >
                    <PhoneOff className="w-4 h-4 mr-2" />
                    结束面试
                  </motion.button>
                </div>
              </div>

              {/* 操作提示 */}
              <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
                {state === 'speaking' && '面试官正在提问，请仔细听...'}
                {state === 'listening' && '正在聆听您的回答，点击下方停止按钮提交'}
                {state === 'processing' && '正在处理...'}
                {state === 'idle' && recognizedText && '点击"提交答案"保存回答，或点击"下一题"跳过'}
                {state === 'idle' && !recognizedText && '等待面试官提问'}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
