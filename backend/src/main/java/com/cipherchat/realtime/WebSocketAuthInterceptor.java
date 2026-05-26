package com.cipherchat.realtime;

import com.cipherchat.auth.JwtService;
import com.cipherchat.security.CurrentUser;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;

    public WebSocketAuthInterceptor(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) return message;

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            String authHeader = accessor.getFirstNativeHeader("Authorization");
            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                String token = authHeader.substring(7);
                try {
                    Claims claims = jwtService.parseToken(token);
                    CurrentUser principal = jwtService.toCurrentUser(claims);
                    // Use userId string as the principal name so convertAndSendToUser(userId,...) routes correctly.
                    // Spring's AbstractAuthenticationToken.getName() returns getUsername() for UserDetails,
                    // which would be the display name — not the UUID we pass to convertAndSendToUser.
                    String principalName = principal.getUserId().toString();
                    UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(principalName, null, principal.getAuthorities());
                    accessor.setUser(auth);
                } catch (JwtException ignored) {
                    // unauthenticated — Spring will reject subscription to private queues
                }
            }
        }
        return message;
    }
}
