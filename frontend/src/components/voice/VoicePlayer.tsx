import { useState, useCallback, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, Volume2, VolumeX, Loader2 } from 'lucide-react';
import { voiceApi } from '../../api/voice';

interface VoicePlayerProps {
  text: string;
  autoPlay?: boolean;
  onPlayStart?: () => void;
  onPlayEnd?: () => void;
}

/**
 * 语音播放组件 - 使用讯飞TTS接口
 */
export default function VoicePlayer({
  text,
  autoPlay = false,
  onPlayStart,
  onPlayEnd,
}: VoicePlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const hasAutoPlayedRef = useRef(false);  // 跟踪是否已经自动播放过

  // 播放语音
  const playAudio = useCallback(async () => {
    if (!text) return;

    try {
      setIsLoading(true);

      // 调用后端TTS接口
      const response = await voiceApi.textToSpeech(text);
      
      // 解码Base64音频数据
      const binaryString = atob(response.audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // 创建Blob URL
      const blob = new Blob([bytes], { type: 'audio/mp3' });
      const audioUrl = URL.createObjectURL(blob);
      
      // 清理之前的URL
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      audioUrlRef.current = audioUrl;

      // 创建Audio元素
      const audio = new Audio(audioUrl);
      audio.volume = isMuted ? 0 : 1;
      audioRef.current = audio;

      audio.onplay = () => {
        setIsPlaying(true);
        setIsLoading(false);
        onPlayStart?.();
      };

      audio.onended = () => {
        setIsPlaying(false);
        onPlayEnd?.();
      };

      audio.onerror = () => {
        setIsPlaying(false);
        setIsLoading(false);
        onPlayEnd?.();
      };

      // 开始播放
      await audio.play();
    } catch (err) {
      console.error('播放失败:', err);
      setIsLoading(false);
    }
  }, [text, isMuted, onPlayStart, onPlayEnd]);

  // 停止播放
  const stopPlayback = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.src = '';  // 清空src以停止加载
    }
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  // 切换播放/暂停
  const togglePlay = useCallback(() => {
    if (isPlaying || isLoading) {
      stopPlayback();
    } else {
      playAudio();
    }
  }, [isPlaying, isLoading, playAudio, stopPlayback]);

  // 切换静音
  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      if (audioRef.current) {
        audioRef.current.volume = !prev ? 0 : 1;
      }
      return !prev;
    });
  }, []);

  // 自动播放 - 只在首次加载时播放一次
  useEffect(() => {
    if (autoPlay && text && !hasAutoPlayedRef.current) {
      hasAutoPlayedRef.current = true;
      playAudio();
    }
  }, [autoPlay, text]);

  // 清理
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  return (
    <div className="flex items-center gap-2">
      {/* 播放/暂停按钮 */}
      <motion.button
        onClick={togglePlay}
        disabled={!text}
        className="w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-900/50 flex items-center justify-center text-primary-600 dark:text-primary-400 hover:bg-primary-200 dark:hover:bg-primary-900 transition-colors disabled:opacity-50"
        whileHover={{ scale: !text ? 1 : 1.05 }}
        whileTap={{ scale: !text ? 1 : 0.95 }}
        title={isPlaying ? '停止' : '播放'}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : isPlaying ? (
          <Pause className="w-4 h-4" />
        ) : (
          <Play className="w-4 h-4" />
        )}
      </motion.button>

      {/* 静音按钮 */}
      <motion.button
        onClick={toggleMute}
        className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        title={isMuted ? '取消静音' : '静音'}
      >
        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </motion.button>

      {/* 播放状态 */}
      {isPlaying && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center gap-1"
        >
          <motion.div
            className="w-1.5 h-1.5 rounded-full bg-primary-500"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 0.8, repeat: Infinity }}
          />
          <span className="text-xs text-slate-500 dark:text-slate-400">
            播放中...
          </span>
        </motion.div>
      )}
    </div>
  );
}
