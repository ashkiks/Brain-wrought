package com.substring.brainwrought.brainwrought_backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "document_metadata")
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class DocumentMetaData {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(unique = false)
    private String file_name;

    @Column(nullable = false)
    private String file_type;

    private Long file_size;
    private Integer total_pages;
    private Integer total_chunks;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Documentstatus status;

    @Column(length = 1000)
    private String error;

    @Column(nullable = false, updatable = false)
    private LocalDateTime created_at;

    private LocalDateTime updated_at;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;
}