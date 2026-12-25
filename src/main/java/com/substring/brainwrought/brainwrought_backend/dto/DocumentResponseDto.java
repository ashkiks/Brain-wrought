package com.substring.brainwrought.brainwrought_backend.dto;

import com.substring.brainwrought.brainwrought_backend.entity.Documentstatus;
import lombok.*;

import java.util.UUID;
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DocumentResponseDto {
    private UUID documentId;
    private String fileName;
    private Documentstatus documentstatus;
    private Long filesize;
    private Integer chunksCreated;
    private Integer chunksDeleted;
    private Long userId;


}
