import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, Square, Play, Volume2, VolumeX, PhoneOff, Loader2 } from 'lucide-react';
import { VoiceInterviewWebSocket, type AsrResult } from '../../api/voiceInterviewWs';
import { RealtimeAudioRecorder } from '../../utils/realtimeAudioRecorder';
import { voiceApi } from '../../api/voice';

// 面试状态
type InterviewState =
  | 'idle'           // 空闲
  | 'speaking'       // 面试官播报中
  | 'listening'      // 等待用户回答
  | 'processing'     // 处理答案中
  | 'ended';         // 结束

interface VoiceInterviewPanelProps {
  question: string;
  questionIndex: number;
  totalQuestions: number;
  onAnswer: (answer: string) => Promise<void>;
  onComplete: () => void;
}

/**
 * 语音面试面板组件（使用讯飞实时语音转写大模型）
 */
export default function VoiceInterviewPanel({
  question,
  questionIndex,
  totalQuestions,
  onAnswer,
  onComplete,
}: VoiceInterviewPanelProps) {
  // 状态
  const [state, setState] = useState<InterviewState>('idle');
  const [recognizedText, setRecognizedText] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);

  // Refs
  const wsRef = useRef<VoiceInterviewWebSocket | null>(null);
  const recorderRef = useRef<RealtimeAudioRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const finalTextRef = useRef<string>('');
  const lastQuestionRef = useRef<string>('');
  const isSpeakingRef = useRef<boolean>(false);

  // 开始听取用户回答
  const startListening = useCallback(async () => {
    setState('listening');
    setRecognizedText('');
    finalTextRef.current = '';
    setError(null);
    setElapsedTime(0);

    console.log('[VoiceInterview] 开始听取回答...');

    try {
      // 创建WebSocket连接
      const ws = new VoiceInterviewWebSocket({
        onConnected: () => {
          console.log('[VoiceInterview] 讯飞服务已连接');
        },
        onAsrResult: (result: AsrResult) => {
          console.log('[VoiceInterview] ASR结果:', result);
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
          console.error('[VoiceInterview] 语音识别错误:', errorMsg);
          setError(errorMsg);
        },
        onComplete: () => {
          console.log('[VoiceInterview] 语音识别完成');
        }
      });

      wsRef.current = ws;
      console.log('[VoiceInterview] 正在连接WebSocket...');
      await ws.connect();
      console.log('[VoiceInterview] WebSocket连接成功');

      // 创建音频录制器
      const recorder = new RealtimeAudioRecorder({
        onAudioData: (data) => {
          if (ws.isReady()) {
            ws.sendAudio(data);
          }
        },
        onError: (errorMsg) => {
          console.error('[VoiceInterview] 音频录制错误:', errorMsg);
          setError(errorMsg);
        }
      });

      recorderRef.current = recorder;
      console.log('[VoiceInterview] 正在启动音频录制...');
      await recorder.start();
      console.log('[VoiceInterview] 音频录制已启动');

      // 开始计时
      timerRef.current = window.setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);

    } catch (err) {
      console.error('[VoiceInterview] 开始听取回答失败:', err);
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
      console.log('[VoiceInterview] 正在播报中，跳过重复调用');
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
        isSpeakingRef.current = false;
        startListening();
      };

      audio.onerror = () => {
        URL.revokeObjectURL(audioUrl);
        isSpeakingRef.current = false;
        setError('语音播报失败');
        startListening();
      };

      await audio.play();
    } catch (err) {
      console.error('语音播报失败:', err);
      isSpeakingRef.current = false;
      setError('语音播报失败');
      startListening();
    }
  }, [isMuted, startListening]);

  // 提交答案
  const submitAnswer = useCallback(async () => {
    const answer = recognizedText.trim();
    if (!answer) {
      setError('请先回答问题');
      return;
    }

    setState('processing');
    setError(null);

    try {
      await stopListening();
      await onAnswer(answer);
    } catch (err) {
      console.error('提交答案失败:', err);
      setError('提交答案失败，请重试');
      setState('idle');
    }
  }, [recognizedText, onAnswer, stopListening]);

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
    onComplete();
  }, [stopListening, onComplete]);

  // 当问题变化时，自动播报（防止重复调用）
  useEffect(() => {
    if (question && question !== lastQuestionRef.current) {
      lastQuestionRef.current = question;
      speakQuestion(question);
    }

    return () => {
      stopListening();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      isSpeakingRef.current = false;
    };
  }, [question]);

  // 格式化时间
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 进度
  const progress = ((questionIndex + 1) / totalQuestions) * 100;

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto p-4">
      {/* 进度条 */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 mb-4 shadow-sm border border-slate-100 dark:border-slate-700">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            第 {questionIndex + 1} 题 / 共 {totalQuestions} 题
          </span>
          <span className="text-sm text-slate-500 dark:text-slate-400">
            {Math.round(progress)}%
          </span>
        </div>
        <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-primary-500 to-primary-600 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      {/* 主要内容区 */}
      <div className="flex-1 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col overflow-hidden">
        {/* 状态显示区 */}
        <div className="flex-1 flex flex-col items-center justify-center p-8">
          <AnimatePresence mode="wait">
            {state === 'speaking' && (
              <motion.div
                key="speaking"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="text-center"
              >
                <div className="w-20 h-20 bg-primary-100 dark:bg-primary-900/50 rounded-full flex items-center justify-center mb-4 mx-auto">
                  <Volume2 className="w-10 h-10 text-primary-600 dark:text-primary-400 animate-pulse" />
                </div>
                <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  面试官正在提问...
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md">
                  {question}
                </p>
              </motion.div>
            )}

            {state === 'listening' && (
              <motion.div
                key="listening"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="text-center w-full max-w-lg"
              >
                <div className="relative w-20 h-20 mx-auto mb-4">
                  <motion.div
                    className="absolute inset-0 bg-red-500 rounded-full"
                    animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  />
                  <div className="relative w-20 h-20 bg-red-500 rounded-full flex items-center justify-center">
                    <Mic className="w-10 h-10 text-white" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  请回答问题
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                  录音中: {formatTime(elapsedTime)}
                </p>

                {/* 识别结果 */}
                <div className="bg-slate-100 dark:bg-slate-700 rounded-xl p-4 text-left min-h-[100px]">
                  <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                    {recognizedText || '等待您开始说话...'}
                  </p>
                </div>
              </motion.div>
            )}

            {state === 'processing' && (
              <motion.div
                key="processing"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="text-center"
              >
                <Loader2 className="w-16 h-16 text-primary-500 animate-spin mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300">
                  正在处理您的回答...
                </h3>
              </motion.div>
            )}

            {state === 'idle' && (
              <motion.div
                key="idle"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="text-center"
              >
                <div className="w-20 h-20 bg-slate-200 dark:bg-slate-700 rounded-full flex items-center justify-center mb-4 mx-auto">
                  <Mic className="w-10 h-10 text-slate-500 dark:text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  准备就绪
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  面试官提问后将自动开始听取您的回答
                </p>

                {recognizedText && (
                  <div className="bg-slate-100 dark:bg-slate-700 rounded-xl p-4 text-left mt-4 min-h-[100px]">
                    <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                      {recognizedText}
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* 错误提示 */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 px-4 py-2 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg text-sm"
            >
              {error}
            </motion.div>
          )}
        </div>

        {/* 控制按钮区 */}
        <div className="border-t border-slate-200 dark:border-slate-700 p-4 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center justify-center gap-4">
            {/* 静音按钮 */}
            <motion.button
              onClick={toggleMute}
              className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              title={isMuted ? '取消静音' : '静音'}
            >
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </motion.button>

            {/* 主按钮 */}
            {state === 'listening' ? (
              <motion.button
                onClick={submitAnswer}
                disabled={!recognizedText.trim()}
                className="w-16 h-16 rounded-full bg-red-500 flex items-center justify-center text-white shadow-lg shadow-red-500/30 hover:bg-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                whileHover={{ scale: recognizedText.trim() ? 1.05 : 1 }}
                whileTap={{ scale: recognizedText.trim() ? 0.95 : 1 }}
                title="停止录音并提交"
              >
                <Square className="w-6 h-6" />
              </motion.button>
            ) : state === 'idle' && recognizedText ? (
              <motion.button
                onClick={submitAnswer}
                disabled={!recognizedText.trim()}
                className="w-16 h-16 rounded-full bg-primary-500 flex items-center justify-center text-white shadow-lg shadow-primary-500/30 hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                title="提交答案"
              >
                <Play className="w-6 h-6" />
              </motion.button>
            ) : (
              <motion.button
                disabled
                className="w-16 h-16 rounded-full bg-slate-300 dark:bg-slate-600 flex items-center justify-center text-slate-500 dark:text-slate-400 cursor-not-allowed"
              >
                <Mic className="w-6 h-6" />
              </motion.button>
            )}

            {/* 结束面试按钮 */}
            <motion.button
              onClick={endInterview}
              className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              title="结束面试"
            >
              <PhoneOff className="w-5 h-5" />
            </motion.button>
          </div>

          {/* 操作提示 */}
          <div className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
            {state === 'speaking' && '面试官正在提问，请仔细听...'}
            {state === 'listening' && '正在聆听您的回答，点击停止按钮提交答案'}
            {state === 'processing' && '正在处理...'}
            {state === 'idle' && recognizedText && '点击提交按钮提交答案'}
            {state === 'idle' && !recognizedText && '等待面试官提问，系统将自动开始听取您的回答'}
          </div>
        </div>
      </div>
    </div>
  );
}
