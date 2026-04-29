package interview.guide.modules.voice.controller;

import interview.guide.common.annotation.RateLimit;
import interview.guide.common.result.Result;
import interview.guide.modules.voice.service.XunfeiAsrService;
import interview.guide.modules.voice.service.XunfeiTtsService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Base64;
import java.util.Map;

/**
 * 语音接口控制器
 * 提供语音识别(ASR)和语音合成(TTS)接口
 */
@Slf4j
@RestController
@RequiredArgsConstructor
public class VoiceController {

    private final XunfeiTtsService ttsService;
    private final XunfeiAsrService asrService;

    /**
     * 语音合成 (Text to Speech)
     * 将文本转换为音频
     */
    @PostMapping("/api/voice/tts")
    @RateLimit(dimensions = {RateLimit.Dimension.GLOBAL}, count = 30)
    public ResponseEntity<byte[]> textToSpeech(@RequestBody Map<String, String> request) {
        String text = request.get("text");
        if (text == null || text.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        
        log.info("TTS请求: {}", text.substring(0, Math.min(text.length(), 50)));
        
        try {
            byte[] audioData = ttsService.synthesize(text);
            
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_TYPE, "audio/wav")
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"speech.wav\"")
                    .body(audioData);
        } catch (Exception e) {
            log.error("TTS合成失败", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    /**
     * 语音识别 (Speech to Text)
     * 将音频转换为文本
     */
    @PostMapping("/api/voice/asr")
    @RateLimit(dimensions = {RateLimit.Dimension.GLOBAL}, count = 30)
    public Result<Map<String, String>> speechToText(@RequestParam("audio") MultipartFile audioFile) {
        log.info("ASR请求: 文件大小={} bytes", audioFile.getSize());
        
        try {
            byte[] audioData = audioData = audioFile.getBytes();
            String text = asrService.recognize(audioData);
            
            return Result.success(Map.of(
                    "text", text,
                    "duration", String.valueOf(audioData.length / 32) // 估算时长(毫秒)
            ));
        } catch (Exception e) {
            log.error("ASR识别失败", e);
            return Result.error("语音识别失败: " + e.getMessage());
        }
    }

    /**
     * 语音识别 (Base64方式)
     * 接收Base64编码的音频数据
     */
    @PostMapping("/api/voice/asr/base64")
    @RateLimit(dimensions = {RateLimit.Dimension.GLOBAL}, count = 30)
    public Result<Map<String, String>> speechToTextBase64(@RequestBody Map<String, String> request) {
        String audioBase64 = request.get("audio");
        if (audioBase64 == null || audioBase64.isBlank()) {
            return Result.error("音频数据不能为空");
        }
        
        log.info("ASR Base64请求: 数据长度={}", audioBase64.length());
        
        try {
            byte[] audioData = Base64.getDecoder().decode(audioBase64);
            String text = asrService.recognize(audioData);
            
            return Result.success(Map.of(
                    "text", text,
                    "duration", String.valueOf(audioData.length / 32)
            ));
        } catch (Exception e) {
            log.error("ASR识别失败", e);
            return Result.error("语音识别失败: " + e.getMessage());
        }
    }

    /**
     * 语音合成返回Base64
     * 返回Base64编码的音频数据，便于前端直接播放
     */
    @PostMapping("/api/voice/tts/base64")
    @RateLimit(dimensions = {RateLimit.Dimension.GLOBAL}, count = 30)
    public Result<Map<String, String>> textToSpeechBase64(@RequestBody Map<String, String> request) {
        String text = request.get("text");
        if (text == null || text.isBlank()) {
            return Result.error("文本不能为空");
        }
        
        log.info("TTS Base64请求: {}", text.substring(0, Math.min(text.length(), 50)));
        
        try {
            byte[] audioData = ttsService.synthesize(text);
            String audioBase64 = Base64.getEncoder().encodeToString(audioData);
            
            return Result.success(Map.of(
                    "audio", audioBase64,
                    "format", "pcm",
                    "sampleRate", "16000"
            ));
        } catch (Exception e) {
            log.error("TTS合成失败", e);
            return Result.error("语音合成失败: " + e.getMessage());
        }
    }
}
