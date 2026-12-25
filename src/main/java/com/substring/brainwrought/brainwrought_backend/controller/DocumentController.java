package com.substring.brainwrought.brainwrought_backend.controller;

import com.substring.brainwrought.brainwrought_backend.dto.ApiResponse;
import com.substring.brainwrought.brainwrought_backend.dto.DocumentMetadataDto;
import com.substring.brainwrought.brainwrought_backend.dto.DocumentResponseDto;
import com.substring.brainwrought.brainwrought_backend.entity.User;
import com.substring.brainwrought.brainwrought_backend.service.DocumentMetaDataService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
//import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/documents")
@Tag(
        name = "Document Management",
        description = "Endpoints for listing, uploading, scanning documents and their vector embeddings."
)
public class DocumentController {

    private final DocumentMetaDataService documentService;

    public DocumentController(DocumentMetaDataService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(
            summary = "Upload a document with format .doc, .docx, .PDF, .MD, and etc.",
            description = "This api is used to upload and read documents."
    )
    public ResponseEntity<ApiResponse<DocumentResponseDto>> documenttoupload(
            @RequestParam("file") MultipartFile file,
            Authentication authentication
    ) {
        // log.info("Documene uploadng started");
        User user = (User) authentication.getPrincipal();

        // process the file
        DocumentResponseDto documentResponseDto = this.documentService.uploadAndProcess(file,user);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.<DocumentResponseDto>builder()
                        .success(true)
                        .data(documentResponseDto)
                        .timestamp(LocalDateTime.now())
                        .message("Document uploaded successfully")
                        .build()
                );
    }
    // api to upload multiple documents at once
    @PostMapping(value = "/upload-multiple", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(
            summary = "Upload and index multiple documents simultaneously",
            description = "This api is used to upload and index multiple documents."
    )
    public ResponseEntity<ApiResponse<List<DocumentResponseDto>>> uploadMultiple(
            @RequestParam("files") List<MultipartFile> files,
            Authentication  authentication
    ) {
        User user = (User) authentication.getPrincipal();
        List<DocumentResponseDto> responseDtos = documentService.uploadMultipleDocuments(files, user);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(
                        ApiResponse.<List<DocumentResponseDto>>builder()
                                .message("Document uploaded successfully")
                                .success(true)
                                .timestamp(LocalDateTime.now())
                                .data(responseDtos)
                                .build()
                );

    }
    //    list all uploaded documents of logged in user
    @GetMapping("/user")
    @Operation(summary = "List all uploaded documents and their indexing status of the logged user")
    public ResponseEntity<ApiResponse<List<DocumentMetadataDto>>> getAllDocumentOfLoggedInUser(
            Authentication authentication
    ){
        User user=(User)authentication.getPrincipal();
        java.util.List<DocumentMetadataDto> documents =documentService.getAllDocumentsByUser(user);
        return ResponseEntity.ok(
                ApiResponse.<List<DocumentMetadataDto>>
                                builder()
                        .message("All documents is here")
                        .success(true)
                        .timestamp(LocalDateTime.now())
                        .data(documents)
                        .build()
        );
    }

// list up all the uploaded documents
//@PreAuthorize("hasRole('ADMIN')")
//list all uploader documents by logged in user
@PreAuthorize("hasRole('ADMIN')")
@GetMapping
@Operation(summary = "List all uploaded documents and their indexing status")
public ResponseEntity<ApiResponse<List<DocumentMetadataDto>>> getAllDocuments(){
    java.util.List<DocumentMetadataDto> documents =documentService.getAllDocuments();
    return ResponseEntity.ok(
            ApiResponse.<List<DocumentMetadataDto>>
                            builder()
                    .message("All documents is here")
                    .success(true)
                    .timestamp(LocalDateTime.now())
                    .data(documents)
                    .build()
    );
}


    @GetMapping("/{id}")
    @Operation(summary = "Get metadata of a specific document by ID")
    public ResponseEntity<ApiResponse<DocumentMetadataDto>> getDocumentById(@PathVariable UUID id) {
        DocumentMetadataDto document = documentService.getDocumentById(id);
        return ResponseEntity.ok(
                ApiResponse.<DocumentMetadataDto>
                                builder()
                        .message("Single document is here")
                        .success(true)
                        .timestamp(LocalDateTime.now())
                        .data(document)
                        .build()
        );
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a document and purge its vector embeddings from vector store")
    public ResponseEntity<ApiResponse<Void>> deleteDocument(@PathVariable UUID id) {
        documentService.deleteDocument(id);
        return ResponseEntity.ok(
                ApiResponse.<Void>
                                builder()
                        .message("Document deleted successfully")
                        .success(true)
                        .timestamp(LocalDateTime.now())
                        .data(null)
                        .build()
        );
    }

}