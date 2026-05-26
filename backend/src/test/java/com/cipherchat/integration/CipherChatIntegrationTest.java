package com.cipherchat.integration;

import com.cipherchat.auth.dto.AuthResponse;
import com.cipherchat.auth.dto.LoginRequest;
import com.cipherchat.auth.dto.RegisterRequest;
import com.cipherchat.conversation.dto.*;
import com.cipherchat.message.dto.CreateMessageRequest;
import com.cipherchat.message.dto.DeviceEnvelopeDto;
import com.cipherchat.message.dto.MessageResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.security.*;
import java.security.spec.NamedParameterSpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class CipherChatIntegrationTest {

    @Container
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16")
            .withDatabaseName("cipherchat_test")
            .withUsername("cipherchat")
            .withPassword("cipherchat");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    @Test
    void registerAndLogin() throws Exception {
        KeyPair kp = generateX25519KeyPair();
        String dhPub = rawPubB64(kp);

        RegisterRequest req = new RegisterRequest(
                "alice_test", "alice_test@example.com", "StrongPass123!",
                "Test Device", "WEB",
                "aGVsbG8=", dhPub,
                "aabbccddeeff001122334455667788990011223344556677889900aabbccddeeff",
                null
        );
        MvcResult result = mvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andReturn();

        AuthResponse resp = mapper.readValue(result.getResponse().getContentAsString(), AuthResponse.class);
        assertThat(resp.accessToken()).isNotBlank();
        assertThat(resp.user().username()).isEqualTo("alice_test");
        assertThat(resp.device()).isNotNull();
        assertThat(resp.device().fingerprint()).isEqualTo("aabbccddeeff001122334455667788990011223344556677889900aabbccddeeff");

        LoginRequest login = new LoginRequest("alice_test@example.com", "StrongPass123!");
        MvcResult loginResult = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(login)))
                .andExpect(status().isOk())
                .andReturn();
        AuthResponse loginResp = mapper.readValue(loginResult.getResponse().getContentAsString(), AuthResponse.class);
        assertThat(loginResp.accessToken()).isNotBlank();
        assertThat(loginResp.registeredDevices()).hasSize(1);
    }

    @Test
    void sendEncryptedMessage() throws Exception {
        KeyPair aliceKp = generateX25519KeyPair();
        KeyPair bobKp   = generateX25519KeyPair();

        RegisterRequest aliceReq = new RegisterRequest(
                "alice_msg", "alice_msg@example.com", "StrongPass123!",
                "Alice Device", "WEB", "aGVsbG8=", rawPubB64(aliceKp),
                randomFingerprint("aabb"),
                null
        );
        AuthResponse alice = register(aliceReq);

        RegisterRequest bobReq = new RegisterRequest(
                "bob_msg", "bob_msg@example.com", "StrongPass123!",
                "Bob Device", "WEB", "d29ybGQ=", rawPubB64(bobKp),
                randomFingerprint("ccdd"),
                null
        );
        AuthResponse bob = register(bobReq);

        ConversationResponse conv = createDirectConversation(alice.accessToken(), bob.user().id());

        // Alice encrypts "Hello, Bob!" for Bob's device using DH(alicePriv, bobPub)
        String[] enc = encryptForKey("Hello, Bob!".getBytes(), rawPubB64(bobKp), aliceKp);
        DeviceEnvelopeDto deviceEnvelope = new DeviceEnvelopeDto(bob.device().id(), enc[1], enc[0]);

        CreateMessageRequest msgReq = new CreateMessageRequest(
                UUID.randomUUID(), "TEXT", null,
                List.of(deviceEnvelope),
                List.of()
        );

        MvcResult msgResult = mvc.perform(post("/api/conversations/" + conv.conversationId() + "/messages")
                        .header("Authorization", "Bearer " + alice.accessToken())
                        .header("X-Device-Id", alice.device().id())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(msgReq)))
                .andExpect(status().isOk()).andReturn();

        MessageResponse msgResp = mapper.readValue(msgResult.getResponse().getContentAsString(), MessageResponse.class);
        assertThat(msgResp.messageId()).isNotNull();
        assertThat(msgResp.envelopes()).hasSize(1);
        // Server must never store or return plaintext
        assertThat(msgResult.getResponse().getContentAsString()).doesNotContain("Hello, Bob!");
        assertThat(msgResult.getResponse().getContentAsString()).contains("ciphertext");
    }

    @Test
    void groupConversationPersistsAvatarAndMembers() throws Exception {
        AuthResponse alice = registerTestUser("alice_group_avatar");
        AuthResponse bob = registerTestUser("bob_group_avatar");
        String avatar = "data:image/png;base64,aGVsbG8=";

        MvcResult result = mvc.perform(post("/api/conversations/group")
                        .header("Authorization", "Bearer " + alice.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(new CreateGroupConversationRequest(
                                "  Weekend chat  ",
                                avatar,
                                List.of(bob.user().id())
                        ))))
                .andExpect(status().isOk())
                .andReturn();

        ConversationResponse response = mapper.readValue(result.getResponse().getContentAsString(), ConversationResponse.class);
        assertThat(response.type()).isEqualTo("GROUP");
        assertThat(response.name()).isEqualTo("Weekend chat");
        assertThat(response.avatarDataUrl()).isEqualTo(avatar);
        assertThat(response.members()).extracting("id")
                .containsExactlyInAnyOrder(alice.user().id(), bob.user().id());
    }

    @Test
    void rejectsNonImageGroupAvatar() throws Exception {
        AuthResponse alice = registerTestUser("alice_bad_avatar");
        AuthResponse bob = registerTestUser("bob_bad_avatar");

        mvc.perform(post("/api/conversations/group")
                        .header("Authorization", "Bearer " + alice.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(new CreateGroupConversationRequest(
                                "Bad avatar",
                                "data:text/plain;base64,aGVsbG8=",
                                List.of(bob.user().id())
                        ))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void addedGroupMemberSeesConversationImmediatelyAndLeavingRemovesAccess() throws Exception {
        AuthResponse alice = registerTestUser("alice_group_members");
        AuthResponse bob = registerTestUser("bob_group_members");
        AuthResponse charlie = registerTestUser("charlie_group_members");

        ConversationResponse conv = createGroupConversation(
                alice.accessToken(),
                "Project chat",
                List.of(bob.user().id())
        );

        mvc.perform(post("/api/conversations/" + conv.conversationId() + "/members")
                        .header("Authorization", "Bearer " + alice.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(new AddGroupMemberRequest(charlie.user().id()))))
                .andExpect(status().isOk());

        MvcResult listResult = mvc.perform(get("/api/conversations")
                        .header("Authorization", "Bearer " + charlie.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        ConversationResponse[] charlieConversations = mapper.readValue(
                listResult.getResponse().getContentAsString(),
                ConversationResponse[].class
        );
        assertThat(List.of(charlieConversations)).extracting(ConversationResponse::conversationId)
                .contains(conv.conversationId());

        mvc.perform(delete("/api/conversations/" + conv.conversationId() + "/members/me")
                        .header("Authorization", "Bearer " + charlie.accessToken()))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/conversations/" + conv.conversationId())
                        .header("Authorization", "Bearer " + charlie.accessToken()))
                .andExpect(status().isForbidden());
    }

    @Test
    void revokingDeviceRequiresEmailVerificationCode() throws Exception {
        AuthResponse alice = registerTestUser("alice_revoke_device");

        mvc.perform(delete("/api/devices/" + alice.device().id())
                        .header("Authorization", "Bearer " + alice.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());

        MvcResult codeResult = mvc.perform(post("/api/devices/verification-code")
                        .header("Authorization", "Bearer " + alice.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        String devCode = mapper.readTree(codeResult.getResponse().getContentAsString()).get("devCode").asText();

        mvc.perform(delete("/api/devices/" + alice.device().id())
                        .header("Authorization", "Bearer " + alice.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(new com.cipherchat.device.dto.RevokeDeviceRequest(devCode))))
                .andExpect(status().isNoContent());
    }

    @Test
    void onlySenderCanDeleteMessageAndDeletedMessageLeavesHistory() throws Exception {
        KeyPair aliceKp = generateX25519KeyPair();
        KeyPair bobKp = generateX25519KeyPair();
        AuthResponse alice = registerTestUser("alice_delete_msg", aliceKp);
        AuthResponse bob = registerTestUser("bob_delete_msg", bobKp);
        ConversationResponse conv = createDirectConversation(alice.accessToken(), bob.user().id());
        MessageResponse message = sendEncryptedMessage(alice, bob, bobKp, conv.conversationId(), "Delete me");

        mvc.perform(delete("/api/conversations/" + conv.conversationId() + "/messages/" + message.messageId())
                        .header("Authorization", "Bearer " + bob.accessToken()))
                .andExpect(status().isForbidden());

        mvc.perform(delete("/api/conversations/" + conv.conversationId() + "/messages/" + message.messageId())
                        .header("Authorization", "Bearer " + alice.accessToken()))
                .andExpect(status().isNoContent());

        MvcResult historyResult = mvc.perform(get("/api/conversations/" + conv.conversationId() + "/messages")
                        .header("Authorization", "Bearer " + bob.accessToken()))
                .andExpect(status().isOk())
                .andReturn();
        MessageResponse[] history = mapper.readValue(historyResult.getResponse().getContentAsString(), MessageResponse[].class);
        assertThat(List.of(history)).extracting(MessageResponse::messageId)
                .doesNotContain(message.messageId());
    }

    // ── helpers ────────────────────────────────────────────────────────────────

    private AuthResponse registerTestUser(String username) throws Exception {
        return registerTestUser(username, generateX25519KeyPair());
    }

    private AuthResponse registerTestUser(String username, KeyPair kp) throws Exception {
        return register(new RegisterRequest(
                username,
                username + "@example.com",
                "StrongPass123!",
                username + " Device",
                "WEB",
                "aGVsbG8=",
                rawPubB64(kp),
                randomFingerprint("f00d"),
                null
        ));
    }

    private AuthResponse register(RegisterRequest req) throws Exception {
        MvcResult r = mvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(req)))
                .andExpect(status().isOk()).andReturn();
        return mapper.readValue(r.getResponse().getContentAsString(), AuthResponse.class);
    }

    private ConversationResponse createGroupConversation(String token, String name, List<UUID> memberIds) throws Exception {
        MvcResult r = mvc.perform(post("/api/conversations/group")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(new CreateGroupConversationRequest(name, null, memberIds))))
                .andExpect(status().isOk()).andReturn();
        return mapper.readValue(r.getResponse().getContentAsString(), ConversationResponse.class);
    }

    private ConversationResponse createDirectConversation(String token, UUID recipientId) throws Exception {
        MvcResult r = mvc.perform(post("/api/conversations/direct")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(new CreateDirectConversationRequest(recipientId))))
                .andExpect(status().isOk()).andReturn();
        return mapper.readValue(r.getResponse().getContentAsString(), ConversationResponse.class);
    }

    private MessageResponse sendEncryptedMessage(AuthResponse sender, AuthResponse recipient, KeyPair recipientKp,
                                                 UUID conversationId, String plaintext) throws Exception {
        String[] enc = encryptForKey(plaintext.getBytes(), rawPubB64(recipientKp), generateX25519KeyPair());
        DeviceEnvelopeDto deviceEnvelope = new DeviceEnvelopeDto(recipient.device().id(), enc[1], enc[0]);
        CreateMessageRequest msgReq = new CreateMessageRequest(
                UUID.randomUUID(), "TEXT", null,
                List.of(deviceEnvelope),
                List.of()
        );
        MvcResult msgResult = mvc.perform(post("/api/conversations/" + conversationId + "/messages")
                        .header("Authorization", "Bearer " + sender.accessToken())
                        .header("X-Device-Id", sender.device().id())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(msgReq)))
                .andExpect(status().isOk()).andReturn();
        return mapper.readValue(msgResult.getResponse().getContentAsString(), MessageResponse.class);
    }

    private static KeyPair generateX25519KeyPair() throws Exception {
        KeyPairGenerator kpg = KeyPairGenerator.getInstance("XDH");
        kpg.initialize(NamedParameterSpec.X25519);
        return kpg.generateKeyPair();
    }

    private static String rawPubB64(KeyPair kp) {
        byte[] encoded = kp.getPublic().getEncoded();
        return Base64.getEncoder().encodeToString(
                Arrays.copyOfRange(encoded, encoded.length - 32, encoded.length));
    }

    private static String randomFingerprint(String prefix) {
        String seed = UUID.randomUUID().toString().replace("-", "")
                + UUID.randomUUID().toString().replace("-", "");
        return (prefix + seed).substring(0, 64);
    }

    /** Client-side encrypt: DH(senderPriv, recipientPub) + HKDF-SHA256 + ChaCha20-Poly1305. Returns [nonce_b64, ciphertext_b64]. */
    private static String[] encryptForKey(byte[] plaintext, String recipientDhPubB64, KeyPair senderKp) throws Exception {
        // Wrap raw private key in PKCS8
        byte[] pkcs8prefix = fromHex("302e020100300506032b656e04220420");
        byte[] rawPriv = Arrays.copyOfRange(senderKp.getPrivate().getEncoded(), senderKp.getPrivate().getEncoded().length - 32, senderKp.getPrivate().getEncoded().length);
        byte[] pkcs8 = new byte[pkcs8prefix.length + rawPriv.length];
        System.arraycopy(pkcs8prefix, 0, pkcs8, 0, pkcs8prefix.length);
        System.arraycopy(rawPriv, 0, pkcs8, pkcs8prefix.length, rawPriv.length);
        PrivateKey priv = KeyFactory.getInstance("XDH").generatePrivate(new PKCS8EncodedKeySpec(pkcs8));

        // Wrap raw public key in SPKI
        byte[] spkiPrefix = fromHex("302a300506032b656e032100");
        byte[] rawPub = Base64.getDecoder().decode(recipientDhPubB64);
        byte[] spki = new byte[spkiPrefix.length + rawPub.length];
        System.arraycopy(spkiPrefix, 0, spki, 0, spkiPrefix.length);
        System.arraycopy(rawPub, 0, spki, spkiPrefix.length, rawPub.length);
        PublicKey pub = KeyFactory.getInstance("XDH").generatePublic(new X509EncodedKeySpec(spki));

        KeyAgreement ka = KeyAgreement.getInstance("XDH");
        ka.init(priv);
        ka.doPhase(pub, true);
        byte[] key = hkdf(ka.generateSecret(), new byte[32], "CipherChat-box-v1".getBytes(), 32);

        byte[] nonce = new byte[12];
        new SecureRandom().nextBytes(nonce);
        Cipher cipher = Cipher.getInstance("ChaCha20-Poly1305");
        cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "ChaCha20"), new IvParameterSpec(nonce));
        byte[] ciphertext = cipher.doFinal(plaintext);

        return new String[]{
            Base64.getEncoder().encodeToString(nonce),
            Base64.getEncoder().encodeToString(ciphertext)
        };
    }

    private static byte[] hkdf(byte[] ikm, byte[] salt, byte[] info, int length) throws Exception {
        Mac hmac = Mac.getInstance("HmacSHA256");
        hmac.init(new SecretKeySpec(salt, "HmacSHA256"));
        byte[] prk = hmac.doFinal(ikm);
        hmac.init(new SecretKeySpec(prk, "HmacSHA256"));
        byte[] infoAndCounter = Arrays.copyOf(info, info.length + 1);
        infoAndCounter[info.length] = 0x01;
        return Arrays.copyOf(hmac.doFinal(infoAndCounter), length);
    }

    private static byte[] fromHex(String hex) {
        byte[] out = new byte[hex.length() / 2];
        for (int i = 0; i < hex.length(); i += 2)
            out[i / 2] = (byte) ((Character.digit(hex.charAt(i), 16) << 4) + Character.digit(hex.charAt(i + 1), 16));
        return out;
    }
}
