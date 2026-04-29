package interview.guide.modules.video.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * WebSocket 配置类
 * 用于视频面试的实时通信
 */
@Configuration
@EnableWebSocketMessageBroker
public class VideoWebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // 配置消息代理前缀
        // /topic 用于广播消息（一对多）
        // /queue 用于点对点消息（一对一）
        registry.enableSimpleBroker("/topic", "/queue");
        // 配置应用目的地前缀（客户端发送消息时使用）
        registry.setApplicationDestinationPrefixes("/app");
        // 配置用户目的地前缀（用于私信）
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // 注册 STOMP 端点，客户端通过该端点连接 WebSocket
        registry.addEndpoint("/ws/video-interview")
            .setAllowedOriginPatterns("*")
            .withSockJS();
    }
}
