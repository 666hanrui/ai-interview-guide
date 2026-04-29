import { useState, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Mic, Square, MicOff } from 'lucide-react';

interface VoiceRecorderProps {
  onRecordingComplete: (audioBlob: Blob) => void;
  onTextRecognized?: (text: string) => void;  // 录音结束时返回最终文本
  onRecognizing?: (text: string) => void;     // 实时返回识别中的文本
  disabled?: boolean;
  maxDuration?: number; // 最大录音时长(秒)
}

export default function VoiceRecorder({
  onRecordingComplete,
  onTextRecognized,
  onRecognizing,
  disabled = false,
  maxDuration = 120,
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const finalTranscriptRef = useRef<string>('');

  // 使用Web Speech API进行实时语音识别
  const startSpeechRecognition = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      console.warn('浏览器不支持Web Speech API');
      setError('您的浏览器不支持语音识别，请使用Chrome或Edge浏览器');
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let finalTranscript = finalTranscriptRef.current;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      finalTranscriptRef.current = finalTranscript;
      
      // 实时回调通知父组件
      const currentText = finalTranscript + interimTranscript;
      if (onRecognizing) {
        onRecognizing(currentText);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('语音识别错误:', event.error);
      if (event.error === 'not-allowed') {
        setError('无法访问麦克风，请检查权限设置');
      }
    };

    recognition.onend = () => {
      // 如果还在录音状态，重新启动识别
      if (isRecording && recognitionRef.current) {
        try {
          recognition.start();
        } catch (e) {
          // 忽略已经启动的错误
        }
      }
    };

    recognition.start();
    return recognition;
  }, [isRecording, onRecognizing]);

  // 开始录音
  const startRecording = useCallback(async () => {
    try {
      setError(null);
      finalTranscriptRef.current = '';

      // 获取麦克风权限
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;
      chunksRef.current = [];

      // 创建MediaRecorder
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') 
          ? 'audio/webm;codecs=opus' 
          : 'audio/webm',
      });

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        onRecordingComplete(audioBlob);

        // 返回最终识别的文本
        const finalText = finalTranscriptRef.current;
        if (finalText && onTextRecognized) {
          onTextRecognized(finalText);
        }

        // 停止所有音轨
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(100);

      // 启动语音识别
      const recognition = startSpeechRecognition();
      recognitionRef.current = recognition;

      setIsRecording(true);
      setRecordingTime(0);

      // 开始计时
      timerRef.current = window.setInterval(() => {
        setRecordingTime((prev) => {
          const newTime = prev + 1;
          if (newTime >= maxDuration) {
            stopRecording();
          }
          return newTime;
        });
      }, 1000);
    } catch (err) {
      console.error('获取麦克风权限失败:', err);
      setError('无法访问麦克风，请检查权限设置');
    }
  }, [maxDuration, onRecordingComplete, onTextRecognized, startSpeechRecognition]);

  // 停止录音
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // 忽略错误
      }
      recognitionRef.current = null;
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setIsRecording(false);
  }, []);

  // 格式化时间
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {/* 录音按钮 */}
      <div className="relative">
        {isRecording && (
          <motion.div
            className="absolute inset-0 rounded-full bg-red-500"
            initial={{ scale: 1, opacity: 0.5 }}
            animate={{ scale: 1.5, opacity: 0 }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
        )}

        <motion.button
          onClick={isRecording ? stopRecording : startRecording}
          disabled={disabled}
          className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-lg ${
            isRecording
              ? 'bg-red-500 hover:bg-red-600 shadow-red-500/30'
              : 'bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 shadow-primary-500/30'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
          whileHover={{ scale: disabled ? 1 : 1.05 }}
          whileTap={{ scale: disabled ? 1 : 0.95 }}
        >
          {isRecording ? (
            <Square className="w-6 h-6 text-white" />
          ) : (
            <Mic className="w-6 h-6 text-white" />
          )}
        </motion.button>
      </div>

      {/* 录音状态 */}
      {isRecording && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2"
        >
          <motion.div
            className="w-2 h-2 rounded-full bg-red-500"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          />
          <span className="text-sm font-medium text-red-500">{formatTime(recordingTime)}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            / {formatTime(maxDuration)}
          </span>
        </motion.div>
      )}

      {/* 提示文字 */}
      {!isRecording && (
        <span className="text-sm text-slate-500 dark:text-slate-400">
          点击麦克风开始录音
        </span>
      )}

      {/* 错误提示 */}
      {error && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-sm text-red-500 flex items-center gap-1"
        >
          <MicOff className="w-4 h-4" />
          {error}
        </motion.div>
      )}
    </div>
  );
}
