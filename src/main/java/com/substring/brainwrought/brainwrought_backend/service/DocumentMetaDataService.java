package com.substring.brainwrought.brainwrought_backend.service;

import com.substring.brainwrought.brainwrought_backend.Repository.DocumentMetaDataRepo;
import com.substring.brainwrought.brainwrought_backend.dto.DocumentMetadataDto;
import com.substring.brainwrought.brainwrought_backend.dto.DocumentResponseDto;
import com.substring.brainwrought.brainwrought_backend.entity.DocumentMetaData;
import com.substring.brainwrought.brainwrought_backend.entity.Documentstatus;
import com.substring.brainwrought.brainwrought_backend.entity.User;
import com.substring.brainwrought.brainwrought_backend.exception.Documentprocessingexception;
import com.substring.brainwrought.brainwrought_backend.exception.ResourceNotFounfException;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.document.Document;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DocumentMetaDataService {
    private static final Logger log = LoggerFactory.getLogger(DocumentMetaDataService.class);

    private final DocumentMetaDataRepo documentMetaDataRepo;
    private final DocumentParserService parserService;
    private final DocumentIngestionService ingestionService;
    private final ModelMapper modelMapper;
    private final JdbcTemplate jdbcTemplate;

    @Transactional
    public DocumentResponseDto uploadAndProcess(MultipartFile file, User user) {
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document";
        String contentType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";

        DocumentMetaData documentMetaData = DocumentMetaData.builder()
                .file_name(fileName)
                .file_type(contentType)
                .status(Documentstatus.UPLOADING)
                .file_size(file.getSize())
                .created_at(LocalDateTime.now())
                .user(user)
                .build();

        documentMetaData = documentMetaDataRepo.save(documentMetaData);

        List<Document> parsedDocs;
        int chunksCreated = 0;
        try {
            parsedDocs = parserService.parse(file);
            chunksCreated = ingestionService.ingest(documentMetaData, parsedDocs);
        } catch (Documentprocessingexception e) {
            log.info("Document metadata deleting due to failed processing");
            documentMetaDataRepo.delete(documentMetaData);
            throw e;
        }

        return DocumentResponseDto.builder()
                .documentId(documentMetaData.getId())
                .fileName(documentMetaData.getFile_name())
                .filesize(documentMetaData.getFile_size())
                .chunksCreated(chunksCreated)
                .documentstatus(documentMetaData.getStatus())
                .userId(user.getId())
                .build();
    }

    public List<DocumentResponseDto> uploadMultipleDocuments(List<MultipartFile> files, User user) {
        List<DocumentResponseDto> responseDtos = new ArrayList<>();
        for (MultipartFile file : files) {
            DocumentResponseDto result = this.uploadAndProcess(file, user);
            responseDtos.add(result);
        }
        return responseDtos;
    }

    public List<DocumentMetadataDto> getAllDocuments() {
        List<DocumentMetaData> allDocuments = documentMetaDataRepo.findAllByOrderByCreated_atDesc();
        return allDocuments.stream()
                .map(documentMetaData -> modelMapper.map(documentMetaData, DocumentMetadataDto.class))
                .toList();
    }

    public List<DocumentMetadataDto> getAllDocumentsByUser(User user) {
        List<DocumentMetaData> documents = documentMetaDataRepo.findByUserOrderByCreated_atDesc(user);
        return documents.stream()
                .map(documentMetaData -> modelMapper.map(documentMetaData, DocumentMetadataDto.class))
                .toList();
    }

    public DocumentMetadataDto getDocumentById(UUID id) {
        DocumentMetaData documentMetaData = documentMetaDataRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFounfException("Document with given id not found !!"));
        return modelMapper.map(documentMetaData, DocumentMetadataDto.class);
    }

    @Transactional
    public void deleteDocument(UUID id) {
        DocumentMetaData documentMetaData = documentMetaDataRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFounfException("Document with given Id does not exist"));
        documentMetaDataRepo.delete(documentMetaData);

        try {
            String deleteVectorsSql = "DELETE FROM vector_store WHERE metadata->>'documentId' = ?";
            int deletedCount = jdbcTemplate.update(deleteVectorsSql, id.toString());
            log.info("Deleted {} vector chunks for document id {}", deletedCount, id);
        } catch (Exception e) {
            log.warn("could not delete vectors from vector store directly: {}", e.getMessage());
        }
    }
}