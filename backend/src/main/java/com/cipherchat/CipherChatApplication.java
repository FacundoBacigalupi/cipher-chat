package com.cipherchat;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class CipherChatApplication {
    public static void main(String[] args) {
        SpringApplication.run(CipherChatApplication.class, args);
    }
}
