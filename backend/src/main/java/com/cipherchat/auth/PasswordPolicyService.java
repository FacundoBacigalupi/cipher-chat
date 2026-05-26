package com.cipherchat.auth;

import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

@Service
public class PasswordPolicyService {

    private static final int MIN_LENGTH = 12;
    private static final int USERNAME_SUBSTRING_LENGTH = 4;

    public void validate(String username, String password) {
        if (password == null || password.length() < MIN_LENGTH) {
            throw new IllegalArgumentException("Password must be at least 12 characters long");
        }

        boolean hasUppercase = false;
        boolean hasLowercase = false;
        boolean hasDigit = false;
        boolean hasSpecial = false;

        for (int i = 0; i < password.length(); i++) {
            char ch = password.charAt(i);
            if (Character.isUpperCase(ch)) {
                hasUppercase = true;
            } else if (Character.isLowerCase(ch)) {
                hasLowercase = true;
            } else if (Character.isDigit(ch)) {
                hasDigit = true;
            } else {
                hasSpecial = true;
            }
        }

        if (!hasUppercase || !hasLowercase || !hasDigit || !hasSpecial) {
            throw new IllegalArgumentException(
                    "Password must include uppercase, lowercase, number, and special characters");
        }

        if (containsUsernameSubstring(username, password)) {
            throw new IllegalArgumentException(
                    "Password cannot contain 4 or more consecutive characters from the username");
        }
    }

    private boolean containsUsernameSubstring(String username, String password) {
        if (username == null || username.length() < USERNAME_SUBSTRING_LENGTH) {
            return false;
        }

        String normalizedUsername = username.toLowerCase(Locale.ROOT);
        String normalizedPassword = password.toLowerCase(Locale.ROOT);
        Set<String> substrings = new HashSet<>();

        for (int i = 0; i <= normalizedUsername.length() - USERNAME_SUBSTRING_LENGTH; i++) {
            substrings.add(normalizedUsername.substring(i, i + USERNAME_SUBSTRING_LENGTH));
        }

        for (String substring : substrings) {
            if (normalizedPassword.contains(substring)) {
                return true;
            }
        }

        return false;
    }
}
