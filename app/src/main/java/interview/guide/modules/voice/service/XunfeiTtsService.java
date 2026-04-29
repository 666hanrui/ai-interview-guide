package interview.guide.modules.voice.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.UUID;

/**
 * 语音合成服务 - 使用 Edge TTS（微软免费高质量中文语音）
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class XunfeiTtsService {

    // 语音人配置
    private static final String VOICE = "zh-CN-XiaoxiaoNeural";  // 晓晓（温柔女声）
    // 其他可选语音人：
    // zh-CN-YunxiNeural   - 云希（阳光男声）
    // zh-CN-YunyangNeural - 云扬（新闻播音）
    // zh-CN-XiaoyiNeural  - 晓伊（活泼女声）

    /**
     * 将文本合成为音频
     *
     * @param text 要合成的文本
     * @return 音频数据 (MP3格式，可直接播放)
     */
    public byte[] synthesize(String text) {
        try {
            log.info("TTS合成开始: text={}", text.substring(0, Math.min(50, text.length())));
            
            // 创建临时文件
            File tempFile = File.createTempFile("tts_" + UUID.randomUUID(), ".mp3");
            tempFile.deleteOnExit();
            
            // 使用 edge-tts 命令生成语音
            // 构建 Python 脚本
            String pythonScript = """
                import asyncio
                import edge_tts
                
                async def main():
                    text = '''%s'''
                    voice = "%s"
                    output_file = "%s"
                    
                    communicate = edge_tts.Communicate(text, voice)
                    await communicate.save(output_file)
                
                asyncio.run(main())
                """.formatted(text.replace("'", "\\'"), VOICE, tempFile.getAbsolutePath().replace("\\", "/"));
            
            // 执行 Python 脚本
            File scriptFile = File.createTempFile("tts_script_", ".py");
            scriptFile.deleteOnExit();
            Files.writeString(scriptFile.toPath(), pythonScript, StandardCharsets.UTF_8);
            
            ProcessBuilder pb = new ProcessBuilder("python3", scriptFile.getAbsolutePath());
            pb.redirectErrorStream(true);
            Process process = pb.start();
            
            // 读取输出
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            process.getInputStream().transferTo(output);
            
            int exitCode = process.waitFor();
            log.info("Edge TTS 执行完成: exitCode={}", exitCode);
            
            if (exitCode != 0) {
                String errorMsg = output.toString(StandardCharsets.UTF_8);
                log.error("Edge TTS 执行失败: {}", errorMsg);
                throw new RuntimeException("语音合成失败: " + errorMsg);
            }
            
            // 读取生成的音频文件
            byte[] audioData = Files.readAllBytes(tempFile.toPath());
            log.info("TTS合成成功，音频大小: {} bytes", audioData.length);
            
            // 清理临时文件
            tempFile.delete();
            scriptFile.delete();
            
            return audioData;
            
        } catch (Exception e) {
            log.error("TTS合成异常", e);
            throw new RuntimeException("语音合成异常: " + e.getMessage(), e);
        }
    }
}
