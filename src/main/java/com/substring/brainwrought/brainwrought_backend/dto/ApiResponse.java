package com.substring.brainwrought.brainwrought_backend.dto;
import lombok.*;


import java.time.LocalDateTime;
@Getter
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ApiResponse<T>{
    private Boolean success;
    private String message;
    private T data;
    private LocalDateTime timestamp;
}
