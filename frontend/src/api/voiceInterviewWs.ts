/**
 * 语音面试WebSocket客户端
 * 连接后端WebSocket，实现实时语音识别
 */

export interface AsrResult {
  text: string;
  isFinal: boolean;
}

export type VoiceInterviewCallback = {
  onConnected: () => void;
  onAsrResult: (result: AsrResult) => void;
  onError: (error: string) => void;
  onComplete: () => void;
};

export class VoiceInterviewWebSocket {
  private ws: WebSocket | null = null;
  private callbacks: VoiceInterviewCallback;
  private isConnected = false;

  constructor(callbacks: VoiceInterviewCallback) {
    this.callbacks = callbacks;
  }

  /**
   * 连接WebSocket
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const wsUrl = this.getWebSocketUrl();
      console.log('连接语音面试WebSocket:', wsUrl);

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('语音面试WebSocket连接已建立');
        this.isConnected = true;
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleMessage(data, resolve);
        } catch (e) {
          console.error('解析WebSocket消息失败:', e);
        }
      };

      this.ws.onerror = (error) => {
        console.error('语音面试WebSocket错误:', error);
        this.callbacks.onError('WebSocket连接错误');
        reject(new Error('WebSocket连接错误'));
      };

      this.ws.onclose = () => {
        console.log('语音面试WebSocket连接关闭');
        this.isConnected = false;
        this.callbacks.onComplete();
      };

      // 设置连接超时
      setTimeout(() => {
        if (!this.isConnected) {
          reject(new Error('WebSocket连接超时'));
        }
      }, 10000);
    });
  }

  /**
   * 发送音频数据
   */
  sendAudio(audioData: ArrayBuffer): void {
    if (!this.isConnected || !this.ws) {
      console.warn('[VoiceInterviewWebSocket] WebSocket未连接，无法发送音频, isConnected:', this.isConnected, 'ws:', !!this.ws);
      return;
    }

    if (this.ws.readyState !== WebSocket.OPEN) {
      console.warn('[VoiceInterviewWebSocket] WebSocket未打开，readyState:', this.ws.readyState);
      return;
    }

    // 将ArrayBuffer转换为Base64
    const base64 = this.arrayBufferToBase64(audioData);
    
    this.ws.send(JSON.stringify({
      type: 'audio',
      data: base64
    }));
  }

  /**
   * 结束音频发送
   */
  endAudio(): void {
    if (!this.isConnected || !this.ws) {
      return;
    }

    this.ws.send(JSON.stringify({
      type: 'end_audio'
    }));
  }

  /**
   * 停止识别
   */
  stop(): void {
    if (this.ws) {
      if (this.isConnected) {
        this.ws.send(JSON.stringify({
          type: 'stop'
        }));
      }
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }

  /**
   * 检查是否已连接
   */
  isReady(): boolean {
    return this.isConnected && this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * 获取WebSocket URL
   */
  private getWebSocketUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    return `${protocol}//${host}/ws/voice-interview`;
  }

  /**
   * 处理接收到的消息
   */
  private handleMessage(
    data: { type: string; text?: string; isFinal?: boolean; message?: string },
    resolve: (value: void) => void
  ): void {
    switch (data.type) {
      case 'connected':
        console.log('讯飞服务连接成功');
        this.callbacks.onConnected();
        resolve();
        break;

      case 'asr_result':
        if (data.text !== undefined && data.isFinal !== undefined) {
          this.callbacks.onAsrResult({
            text: data.text,
            isFinal: data.isFinal
          });
        }
        break;

      case 'error':
        console.error('讯飞服务错误:', data.message);
        this.callbacks.onError(data.message || '未知错误');
        break;

      case 'complete':
        console.log('讯飞服务识别完成');
        this.callbacks.onComplete();
        break;

      default:
        console.log('未知消息类型:', data.type);
    }
  }

  /**
   * ArrayBuffer转Base64
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }
}
