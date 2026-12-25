package com.substring.brainwrought.brainwrought_backend.dto;

import com.substring.brainwrought.brainwrought_backend.entity.Documentstatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DocumentMetadataDto {

    private UUID id;
    private String file_name ;
    private String file_type ;
    private Long file_size;
    private Integer total_pages;
    private Integer total_chunks;
    private Documentstatus status;
    private String error;
    private LocalDateTime created_at;
    private LocalDateTime updated_at;

}
