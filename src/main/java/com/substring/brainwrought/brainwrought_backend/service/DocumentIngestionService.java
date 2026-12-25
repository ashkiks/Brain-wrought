package com.substring.brainwrought.brainwrought_backend.service;


import com.substring.brainwrought.brainwrought_backend.Repository.DocumentMetaDataRepo;
import com.substring.brainwrought.brainwrought_backend.config.AppProperties;
import com.substring.brainwrought.brainwrought_backend.entity.DocumentMetaData;
import com.substring.brainwrought.brainwrought_backend.entity.Documentstatus;
import com.substring.brainwrought.brainwrought_backend.exception.Documentprocessingexception;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.document.Document;
import org.springframework.ai.transformer.splitter.TokenTextSplitter;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DocumentIngestionService {
    private final static Logger log =  LoggerFactory.getLogger(DocumentIngestionService.class);
    private final VectorStore vectorStore;
    private final DocumentMetaDataRepo documentMetaDataRepo;
    private final AppProperties appProperties;
    public int  ingest(DocumentMetaData metadata, List<Document> parsedDocs) {
        log.info("Ingesting document [id={}, name={}, pages={}]", metadata.getId(),metadata.getFile_name(), metadata.getFile_size());
        try{
            metadata.setStatus(Documentstatus.PROCESSING);
            metadata.setTotal_pages(parsedDocs.size());
            //1. text chunking karenge document ko chunk me divide karenge tokentextsplitter

            TokenTextSplitter tokenTextSplitter= TokenTextSplitter.builder()
                    .withChunkSize(appProperties.getRag().getChunkSize())
                    .withMinChunkSizeChars(appProperties.getRag().getMinChunkSizeChars())
                    .withMinChunkLengthToEmbed(appProperties.getRag().getMinChunkLengthToEmbed())
                    .withMaxNumChunks(appProperties.getRag().getMaxNumChunks())
                    .withKeepSeparator(true)
                    .build();

            List<Document> chunks = tokenTextSplitter.apply(parsedDocs);
            if(chunks.isEmpty()){
                metadata.setStatus(Documentstatus.FAILED);
          //   metadata.setErrorMessage("Document appears to be empty or unscannable");
                documentMetaDataRepo.save(metadata);
                return 0;
            }





            //2. meta data enrichment on each chunk
            List<Document> enrichedChunks = new ArrayList<>();
            for (int i = 0; i < chunks.size(); i++) {
                Document chunk = chunks.get(i);
                Map<String, Object> enrichedMetadata = new HashMap<>(chunk.getMetadata());
                //changing this here:
                enrichedMetadata.remove("documentId");
                enrichedMetadata.remove("docId");
                enrichedMetadata.remove("parent_document_id");
                //prev was only this ->
                enrichedMetadata.put("documentId", metadata.getId().toString());
                enrichedMetadata.put("fileName", metadata.getFile_name());
                enrichedMetadata.put("contentType", metadata.getFile_type());
                enrichedMetadata.put("chunkIndex", i);
//this step is very important for user based document
                enrichedMetadata.put("userId", metadata.getUser().getId().toString());
                //preserve or calculate page no. if available
                Object pageNumber = chunk.getMetadata().get("page_number");
                if (pageNumber == null) {
                    pageNumber = chunk.getMetadata().get("pageNumber");

                }  if (pageNumber != null) {
                    enrichedMetadata.put("pageNumber", pageNumber);
                }Document enrichedDoc = new Document(chunk.getText(), enrichedMetadata);
                enrichedChunks.add(enrichedDoc);
            }






            //3. write chunks and embedding to pg vector
            log.info("Writing {} vector chunks to PgVectorStore for document: {}", enrichedChunks.size(), metadata.getFile_name());

            vectorStore.add(enrichedChunks);
            // update document status to index
            metadata.setStatus(Documentstatus.INDEXED);
            metadata.setTotal_chunks(enrichedChunks.size());
//            metadata.setErrorMessage(null);
            documentMetaDataRepo.save(metadata);
            log.info("Successfully indexed document [id={}, name={}, chunks={}]", metadata.getId(), metadata.getFile_name(), enrichedChunks.size());
            return enrichedChunks.size();

        }catch (Exception e){
            log.error("Failed to ingest document into vector store: {}", metadata.getFile_name(), e);
            metadata.setStatus(Documentstatus.FAILED);
            //metadata.setErrorMessage(e.getMessage());
            documentMetaDataRepo.save(metadata);
            throw new Documentprocessingexception("Failed to index document: " + e.getMessage(), e);

        }



//        return 0;
    }
}
