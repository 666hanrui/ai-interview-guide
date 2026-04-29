import { request } from './request';

export interface TtsResponse {
  audio: string;      // Base64编码的音频数据
  format: string;     // 音频格式
  sampleRate: string; // 采样率
}

export interface AsrResponse {
  text: string;       // 识别出的文本
  duration: string;   // 音频时长(毫秒)
}

export const voiceApi = {
  /**
   * 语音合成 (Text to Speech)
   * 将文本转换为音频
   */
  async textToSpeech(text: string): Promise<TtsResponse> {
    return request.post<TtsResponse>('/api/voice/tts/base64', { text }, {
      timeout: 30000, // 30秒超时
    });
  },

  /**
   * 语音识别 (Speech to Text)
   * 将音频转换为文本
   */
  async speechToText(audioBlob: Blob): Promise<AsrResponse> {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.wav');
    
    return request.upload<AsrResponse>('/api/voice/asr', formData, {
      timeout: 30000, // 30秒超时
    });
  },

  /**
   * 语音识别 (Base64方式)
   */
  async speechToTextBase64(audioBase64: string): Promise<AsrResponse> {
    return request.post<AsrResponse>('/api/voice/asr/base64', { audio: audioBase64 }, {
      timeout: 30000,
    });
  },
};
