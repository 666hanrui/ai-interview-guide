/**
 * 实时音频录制器
 * 使用ScriptProcessorNode捕获麦克风音频，转换为PCM格式
 */

export interface AudioRecorderCallbacks {
  onAudioData: (data: ArrayBuffer) => void;
  onError: (error: string) => void;
}

export class RealtimeAudioRecorder {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private processorNode: any = null; // ScriptProcessorNode (deprecated but widely supported)
  private isRecording = false;
  private callbacks: AudioRecorderCallbacks;

  // 音频参数
  private readonly sampleRate = 16000;
  private readonly channels = 1;

  constructor(callbacks: AudioRecorderCallbacks) {
    this.callbacks = callbacks;
  }

  /**
   * 开始录制
   * @param existingStream 可选的现有音频流，如果不提供则自己请求麦克风权限
   */
  async start(existingStream?: MediaStream): Promise<void> {
    if (this.isRecording) {
      console.warn('[RealtimeAudioRecorder] 已经在录制中');
      return;
    }

    try {
      console.log('[RealtimeAudioRecorder] 开始初始化音频录制...');
      
      // 检查浏览器支持
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('您的浏览器不支持麦克风功能，请使用最新版本的Chrome、Firefox或Edge浏览器');
      }

      // 如果提供了现有的音频流，直接使用；否则自己请求
      if (existingStream) {
        console.log('[RealtimeAudioRecorder] 使用现有的音频流');
        this.mediaStream = existingStream;
      } else {
        console.log('[RealtimeAudioRecorder] 开始请求麦克风权限...');
        
        // 获取麦克风权限
        this.mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            sampleRate: this.sampleRate,
            channelCount: this.channels
          }
        });
        
        console.log('[RealtimeAudioRecorder] 麦克风权限获取成功');
      }

      // 检查音频轨道是否可用
      const audioTracks = this.mediaStream.getAudioTracks();
      console.log('[RealtimeAudioRecorder] 音频轨道数量:', audioTracks.length);
      
      if (audioTracks.length === 0) {
        throw new Error('未检测到麦克风设备');
      }
      
      const audioTrack = audioTracks[0];
      console.log('[RealtimeAudioRecorder] 音频轨道信息:', {
        label: audioTrack.label,
        enabled: audioTrack.enabled,
        muted: audioTrack.muted,
        readyState: audioTrack.readyState
      });

      // 创建音频上下文
      this.audioContext = new AudioContext({
        sampleRate: this.sampleRate
      });

      console.log('[RealtimeAudioRecorder] AudioContext 创建成功，采样率:', this.audioContext.sampleRate);

      // 创建源节点
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);

      // 使用ScriptProcessorNode（兼容性更好）
      // 注意：ScriptProcessorNode已废弃但浏览器支持更广泛
      const bufferSize = 4096;
      this.processorNode = this.audioContext.createScriptProcessor(
        bufferSize,
        this.channels,
        this.channels
      );

      let audioDataCount = 0;
      this.processorNode.onaudioprocess = (audioProcessingEvent: AudioProcessingEvent) => {
        if (!this.isRecording) return;

        const inputBuffer = audioProcessingEvent.inputBuffer;
        const inputData = inputBuffer.getChannelData(0);

        // 检查是否有音频数据
        const hasAudio = inputData.some(sample => Math.abs(sample) > 0.01);
        
        // 转换为16位PCM
        const pcmData = this.floatTo16BitPCM(inputData);

        // 每100次回调输出一次日志
        audioDataCount++;
        if (audioDataCount % 100 === 0) {
          console.log(`[RealtimeAudioRecorder] 已处理 ${audioDataCount} 个音频块，有音频数据: ${hasAudio}`);
        }

        // 回调音频数据
        this.callbacks.onAudioData(pcmData.buffer as ArrayBuffer);
      };

      // 连接节点
      this.sourceNode.connect(this.processorNode);
      this.processorNode.connect(this.audioContext.destination);

      this.isRecording = true;
      console.log('[RealtimeAudioRecorder] 开始录制音频');

    } catch (error) {
      console.error('[RealtimeAudioRecorder] 开始录制失败:', error);
      
      // 提供更详细的错误信息
      let errorMessage = '无法访问麦克风';
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') {
          errorMessage = '麦克风权限被拒绝，请在浏览器设置中允许访问麦克风';
        } else if (error.name === 'NotFoundError') {
          errorMessage = '未检测到麦克风设备，请确认麦克风已连接';
        } else if (error.name === 'NotReadableError') {
          errorMessage = '麦克风被其他应用占用，请关闭其他使用麦克风的程序';
        } else if (error.name === 'OverconstrainedError') {
          errorMessage = '麦克风配置不兼容，请尝试更换浏览器';
        } else {
          errorMessage = error.message || '无法访问麦克风';
        }
      }
      
      this.callbacks.onError(errorMessage);
      throw error;
    }
  }

  /**
   * 停止录制
   */
  stop(): void {
    if (!this.isRecording) {
      return;
    }

    this.isRecording = false;

    // 断开节点连接
    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    // 关闭音频上下文
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    // 注意：如果使用的是外部提供的 stream，不关闭它
    // 只有自己创建的 stream 才需要关闭
    // 这里我们不关闭 mediaStream，因为可能是外部提供的

    console.log('[RealtimeAudioRecorder] 停止录制音频');
  }

  /**
   * 检查是否正在录制
   */
  isActive(): boolean {
    return this.isRecording;
  }

  /**
   * 将Float32Array转换为16位PCM Int16Array
   */
  private floatTo16BitPCM(float32Array: Float32Array): Int16Array {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      // 将-1.0到1.0的浮点数转换为-32768到32767的整数
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      int16Array[i] = s < 0 ? s * 32768 : s * 32767;
    }
    return int16Array;
  }
}
