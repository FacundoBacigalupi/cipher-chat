package com.cipherchat.device;

import com.cipherchat.user.User;
import com.cipherchat.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
public class DeviceVerificationService {

    private static final Logger log = LoggerFactory.getLogger(DeviceVerificationService.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final DeviceVerificationCodeRepository repository;
    private final UserService userService;
    private final PasswordEncoder passwordEncoder;

    // Optional — only present when spring.mail.host is configured
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${cipherchat.mail.from:noreply@cipherchat.local}")
    private String mailFrom;

    @Value("${cipherchat.mail.enabled:false}")
    private boolean mailEnabled;

    public DeviceVerificationService(DeviceVerificationCodeRepository repository,
                                     UserService userService,
                                     PasswordEncoder passwordEncoder) {
        this.repository = repository;
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public String sendCode(UUID userId) {
        User user = userService.getById(userId);
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));

        DeviceVerificationCode record = new DeviceVerificationCode();
        record.setUser(user);
        record.setCodeHash(passwordEncoder.encode(code));
        record.setExpiresAt(Instant.now().plus(10, ChronoUnit.MINUTES));
        repository.save(record);

        if (!mailEnabled || mailSender == null) {
            log.warn("Device verification mail is disabled. Code for {} is: {}", user.getEmail(), code);
            return code;  // returned as devCode in response — visible in frontend dev mode
        }

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(mailFrom);
            message.setTo(user.getEmail());
            message.setSubject("CipherChat device verification code");
            message.setText("Your CipherChat device verification code is: " + code + "\n\nIt expires in 10 minutes.");
            mailSender.send(message);
            return null;  // don't expose code in response when mail is sent
        } catch (MailException ex) {
            throw new IllegalStateException("Could not send verification email");
        }
    }

    @Transactional
    public void verifyAndConsume(UUID userId, String code) {
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("Verification code is required");
        }

        Instant now = Instant.now();
        DeviceVerificationCode match = repository.findByUserIdAndConsumedAtIsNullOrderByCreatedAtDesc(userId)
                .stream()
                .filter(record -> record.getExpiresAt().isAfter(now))
                .filter(record -> passwordEncoder.matches(code.trim(), record.getCodeHash()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired verification code"));

        match.setConsumedAt(now);
        repository.save(match);
    }
}
