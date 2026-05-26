package com.cipherchat.security;

import com.cipherchat.user.User;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public class CurrentUser implements UserDetails {

    private final UUID userId;
    private final String username;
    private final UUID deviceId;
    private User user;

    public CurrentUser(UUID userId, String username, UUID deviceId) {
        this.userId = userId;
        this.username = username;
        this.deviceId = deviceId;
    }

    public UUID getUserId() { return userId; }
    public UUID getDeviceId() { return deviceId; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    @Override public String getUsername() { return username; }
    @Override public String getPassword() { return null; }
    @Override public boolean isAccountNonExpired() { return true; }
    @Override public boolean isAccountNonLocked() { return true; }
    @Override public boolean isCredentialsNonExpired() { return true; }
    @Override public boolean isEnabled() { return true; }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_USER"));
    }
}
