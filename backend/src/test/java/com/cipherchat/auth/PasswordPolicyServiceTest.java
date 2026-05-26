package com.cipherchat.auth;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PasswordPolicyServiceTest {

    private final PasswordPolicyService service = new PasswordPolicyService();

    @Test
    void acceptsStrongPassword() {
        assertThatCode(() -> service.validate("alice_test", "StrongPass123!"))
                .doesNotThrowAnyException();
    }

    @Test
    void rejectsPasswordWithoutAllCharacterClasses() {
        assertThatThrownBy(() -> service.validate("alice_test", "strongpass123"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("uppercase, lowercase, number, and special");
    }

    @Test
    void rejectsUsernameSubstringOfFourCharacters() {
        assertThatThrownBy(() -> service.validate("alice_test", "SafeAlice123!"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("username");
    }
}
