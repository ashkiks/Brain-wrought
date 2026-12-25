package com.substring.brainwrought.brainwrought_backend.controller;

import com.substring.brainwrought.brainwrought_backend.dto.*;
import com.substring.brainwrought.brainwrought_backend.entity.User;
import com.substring.brainwrought.brainwrought_backend.service.RagService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.apache.xmlbeans.impl.xb.xsdschema.Public;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/v1/chat")
@Tag(
        name = "Chat hai bro",
        description = "All chat related apis goes here."

)
@RequiredArgsConstructor
public class Chatcontroller {
    private final RagService ragService;
    @PostMapping("/query")
    @Operation(summary = "Ask a question against all documents or a specific document with citations")
    public ResponseEntity<ApiResponse<ChatResponseDto>> askQuestion(
            @Valid @RequestBody ChatRequestDto requestDto,
            Authentication authentication
    ) {

      User user=(User)authentication.getPrincipal();
        ChatResponseDto chatResponseDto = ragService.askQuestion(requestDto,user);
        return ResponseEntity.ok(
                ApiResponse.
                        <ChatResponseDto>
                        builder()
                        .success(true)
                        .message(null)
                        .data(chatResponseDto)
                        .timestamp(LocalDateTime.now())
                        .build()
        );

    }
    @PostMapping(value = "/stream", produces = MediaType.TEXT_PLAIN_VALUE)
    @Operation(summary = "Stream real-time Q&A answer tokens via Server-Sent Events (SSE)")
    public Flux<String> streamQuestion(
            @Valid @RequestBody ChatRequestDto requestDto,
            Authentication authentication
    ){
       User user= (User) authentication.getPrincipal();
        return ragService.streamQuestionAnswers(requestDto,user);
    }
    @PostMapping("/search/similarity")
    @Operation(summary = "Perform semantic similarity search on stored document vectors")
    public ResponseEntity<ApiResponse<SearchResultDto>> searchSimilar(
            @Valid @RequestBody SearchRequestDto request,
            Authentication authentication

    ) {

        User user= (User) authentication.getPrincipal();
        SearchResultDto results = ragService.searchSimilarChunks(request,user);
        return ResponseEntity.ok(
                ApiResponse.
                        <SearchResultDto>
                        builder()
                        .success(true)
                        .message(null)
                        .data(results)
                        .timestamp(LocalDateTime.now())
                        .build()
        );
    }





}
