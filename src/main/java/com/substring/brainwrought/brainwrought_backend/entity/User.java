package com.substring.brainwrought.brainwrought_backend.entity;

import jakarta.persistence.*;
import lombok.*;
import com.substring.brainwrought.brainwrought_backend.entity.DocumentMetaData;

import java.util.LinkedHashSet;
import java.util.Set;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(unique = true, nullable = false)
    private String username;
    @Column(unique = false)
    private String password;
    @Column(unique = true, nullable = false)
    private String email;
    @Enumerated(EnumType.STRING)
    private Role role;

    @OneToMany(mappedBy = "user" ,cascade = CascadeType.ALL, orphanRemoval = true)
    private Set<DocumentMetaData> documentMetaDataSet = new LinkedHashSet<>();

}
