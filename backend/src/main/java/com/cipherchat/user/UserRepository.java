package com.cipherchat.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmail(String email);
    Optional<User> findByUserTagIgnoreCase(String userTag);
    boolean existsByEmail(String email);

    @Query("""
        SELECT u FROM User u
        WHERE u.enabled = true
          AND (LOWER(u.username) LIKE LOWER(CONCAT('%', :query, '%'))
               OR LOWER(u.userTag) LIKE LOWER(CONCAT('%', :query, '%')))
        ORDER BY u.username ASC
        """)
    List<User> searchByUsernameOrTag(String query);
}
