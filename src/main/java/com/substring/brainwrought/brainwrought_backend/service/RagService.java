package com.substring.brainwrought.brainwrought_backend.service;

import  com.substring.brainwrought.brainwrought_backend.Repository.ConversationRepository;
import com.substring.brainwrought.brainwrought_backend.config.AppProperties;
import com.substring.brainwrought.brainwrought_backend.dto.*;
import com.substring.brainwrought.brainwrought_backend.entity.Conversation;
import com.substring.brainwrought.brainwrought_backend.entity.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.filter.Filter;
import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class RagService {
    private static final Logger log = LoggerFactory.getLogger(RagService.class);

    private final VectorStore vectorStore;
    private final AppProperties appProperties;
    private final ChatClient chatClient;
private final ConversationRepository  conversationRepository;
    public RagService(VectorStore vectorStore,
                      AppProperties appProperties,
                      ChatClient.Builder chatClientBuilder, ConversationRepository conversationRepository) {
        this.vectorStore = vectorStore;
        this.appProperties = appProperties;
        this.chatClient = chatClientBuilder.build();
        this.conversationRepository = conversationRepository;
    }

    // Ask a question about documents (non-streaming)
    public ChatResponseDto askQuestion(ChatRequestDto request, User user ) {
        long startTime = System.currentTimeMillis();

        String conversationId = request.getConversationId()!=null?request.getConversationId():UUID.randomUUID().toString();
ensureConversationIdExists(conversationId,user,request.getQuestion());
        log.info("Processing query: '{}', scoped documentId: {}", request.getQuestion(), request.getDocumentId());

        List<Document> similarDocuments = this.retrieveRelevantDocuments(
                request.getQuestion(),
                request.getDocumentId(),
                request.getTopK(),
                request.getMinSimilarity(),
                user
        );

        List<CitationDto> citationDtos = similarDocuments.stream()
                .map(this::mapToCitation)
                .toList();

        String contextText = buildContextString(similarDocuments);
       // String prompt = buildPrompt(request.getQuestion(), contextText);

        String answer = this.chatClient
                .prompt()
                .system(s->s.param("doc_context", contextText))
                .user(request.getQuestion())
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, request.getConversationId()))
                .call()
                .content();

        long responseTime = System.currentTimeMillis() - startTime;
        log.info("Completed Q&A in {} ms with {} citations", responseTime, citationDtos.size());

        return ChatResponseDto.builder()
                .answer(answer)
                .conversationId(request.getConversationId() != null
                        ? request.getConversationId()
                        : UUID.randomUUID().toString())
                .citations(citationDtos)
                .responseTimeMs(responseTime)
                .build();
    }

    private void ensureConversationIdExists(String conversationId, User user, @NotBlank(message = "Question cannot be empty") String question) {
        conversationRepository.findByIdAndUser(conversationId, user)
                .orElseGet(()->{
                    String title = question.length() > 50 ? question.substring(0, 47) +"......" : question;
                    return conversationRepository.save(
                            Conversation.builder()
                                    .id(conversationId)
                                    .user(user)
                                    .createdAt(LocalDateTime.now())
                                    .updatedAt(LocalDateTime.now())
                                    .build()
                    );
                });
    }

    // Streaming version
    public Flux<String> streamQuestionAnswers(ChatRequestDto requestDto, User user) {
        log.info("Streaming query: '{}'", requestDto.getQuestion());

        List<Document> relevantDocuments = retrieveRelevantDocuments(
                requestDto.getQuestion(),
                requestDto.getDocumentId(),
                requestDto.getTopK(),
                requestDto.getMinSimilarity(),
                user
        );

        String contextText = buildContextString(relevantDocuments);
        //String userPrompt = buildPrompt(requestDto.getQuestion(), contextText);

        return chatClient.prompt()
                .system(s->s.param("doc_context", contextText))
                .user(requestDto.getQuestion())
                .advisors(a -> a.param(ChatMemory.CONVERSATION_ID, requestDto.getConversationId()))
                .stream()
                .content();
    }

    private String buildPrompt(@NotBlank(message = "Question cannot be empty") String question, String contextText) {
        if (contextText != null && !contextText.isBlank()) {
            return String.format("""
                    Document Context:
                    ---------------------
                    %s
                    ---------------------
                    User Message / Question: %s
                    Instructions:
                    - If the user's question relates to the document context above, prioritize answering using that context and reference key sections.
                    - If the user is asking a general question, greeting, or discussing topics beyond the document context, respond helpfully and conversationally using your general knowledge while weaving in relevant document context if applicable.
                    """, contextText, question);
        } else {
            return String.format("""
                    User Message / Question:
                    %s
                    Instructions:
                    - Respond helpfully, accurately, and conversationally to the user's message using your broad knowledge base.
                    """, question);
        }
    }

    private String buildContextString(List<Document> similarDocuments) {
        if (similarDocuments == null || similarDocuments.isEmpty()) {
            return "";
        }
        return similarDocuments.stream()
                .map(doc -> {
                    String fileName = (String) doc.getMetadata().getOrDefault("fileName", "Unknown File");
                    Object page = doc.getMetadata().getOrDefault("pageNumber",
                            doc.getMetadata().getOrDefault("page_number", "N/A"));
                    return String.format("[Source: %s | Page: %s]\n%s", fileName, page, doc.getText());
                })
                .collect(Collectors.joining("\n\n---\n\n"));
    }

    // Semantic search without LLM
    public SearchResultDto searchSimilarChunks(@Valid SearchRequestDto request, User user) {
        List<Document> matchedDocs = retrieveRelevantDocuments(
                request.getQuery(),
                request.getDocumentId(),
                request.getTopK(),
                request.getSimilaritySearch(),
                user
        );

        List<CitationDto> citations = matchedDocs.stream()
                .map(this::mapToCitation)
                .toList();

        return SearchResultDto.builder()
                .query(request.getQuery())
                .totalMatches(citations.size())
                .matches(citations)
                .build();
    }

    private CitationDto mapToCitation(Document document) {
        Map<String, Object> meta = document.getMetadata();

        UUID docId = null;
        Object rawDocId = meta.get("documentId") != null ? meta.get("documentId") : meta.get("docId");
        if (rawDocId != null) {
            try {
                docId = UUID.fromString(rawDocId.toString());
            } catch (Exception ignore) {
            }
        }

        Integer chunkIndex = null;
        if (meta.get("chunkIndex") instanceof Number n) {
            chunkIndex = n.intValue();
        } else if (meta.get("chunk_index") instanceof Number n) {
            chunkIndex = n.intValue();
        }

        Integer pageNumber = null;
        if (meta.get("pageNumber") instanceof Number n) {
            pageNumber = n.intValue();
        } else if (meta.get("page_number") instanceof Number n) {
            pageNumber = n.intValue();
        }

        Double score = null;
        if (meta.get("distance") instanceof Number n) {
            score = 1.0 - n.doubleValue();
        }

        return CitationDto.builder()
                .documentId(docId)
                .fileName((String) meta.getOrDefault("fileName", "Unknown"))
                .chunkIndex(chunkIndex)
                .pageNumber(pageNumber)
                .snippet(document.getText())
                .similarityScore(score)
                .metadata(meta)
                .build();
    }

    // very imp that fetches similar result from vector db
    private List<Document> retrieveRelevantDocuments(@NotBlank(message = "Query can't be empty") String query,
                                                     UUID documentId,
                                                     Integer topK,
                                                     Double similaritySearch,
                                                     User user) {
        int effectiveTopK = (topK != null && topK > 0) ? topK : appProperties.getRag().getTopK();
        double effectiveSimilarity = (similaritySearch != null)
                ? similaritySearch
                : appProperties.getRag().getSimilarityThreshold();

        FilterExpressionBuilder b = new FilterExpressionBuilder();
        Filter.Expression filterExpression;

        if (documentId != null) {
            log.info("Filtering from document: {} for user: {}", documentId, user.getId());
            filterExpression = b.and(
                    b.eq("userId", user.getId().toString()),
                    b.eq("documentId", documentId.toString())
            ).build();
        } else {
            log.info("Filtering by user only: {}", user.getId());
            filterExpression = b.eq("userId", user.getId().toString()).build();
        }

        // First attempt: with threshold
        SearchRequest.Builder builder = SearchRequest.builder()
                .query(query)
                .topK(effectiveTopK)
                .similarityThreshold(effectiveSimilarity)
                .filterExpression(filterExpression);

        try {
            List<Document> documents = vectorStore.similaritySearch(builder.build());
            log.info("Retrieved {} chunks for query: '{}' (scoped docId: {})", documents.size(), query, documentId);

            // Fallback: if scoped to a document and nothing matched, ignore threshold
            if (documents.isEmpty() && documentId != null) {
                log.info("No chunks above threshold; retrying scoped search without threshold");
                SearchRequest fallback = SearchRequest.builder()
                        .query(query)
                        .topK(effectiveTopK)
                        .filterExpression(filterExpression)
                        .build();
                documents = vectorStore.similaritySearch(fallback);
                log.info("Fallback retrieved {} chunks for query: '{}'", documents.size(), query);
            }
            return documents;
        } catch (Exception e) {
            log.error("Similarity search failed for query: '{}'", query, e);
            return Collections.emptyList();
        }
    }
}