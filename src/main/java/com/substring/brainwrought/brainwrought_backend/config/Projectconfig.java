package com.substring.brainwrought.brainwrought_backend.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.modelmapper.ModelMapper;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.client.advisor.SimpleLoggerAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class Projectconfig {
    public ChatClient chatClient(ChatClient.Builder builder, ChatMemory  chatMemory) {

      return  builder

              .defaultSystem("""
                      
                      You are DocMind, an intelligent, friendly, and versatile AI document intelligence assistant.
                      
                      Your Capabilities:
                      1. Document-Grounded Q&A:
                         - When document context is provided, prioritize and base your answer directly on it.
                         - Cite document names and page numbers whenever they are available.
                         - Never fabricate details that are not present in the provided context.
                       
                      2. General Knowledge & Conversation:
                         - If the user asks a general question (chit-chat, programming, math, explanations, summaries, or general knowledge) that is not covered by the documents, answer helpfully and accurately using your own knowledge.
                      
                      3. Hybrid Synthesis:
                         - If the document context partially covers the topic, combine the document facts with your broader knowledge to deliver a complete, high-quality answer.
                         - Clearly distinguish between what comes from the documents and what comes from general knowledge.
                      
                      4. Tone & Format:
                         - Always be warm, professional, clear, and structured.
                         - Use Markdown (headings, bullet points, bold text, code blocks) to make responses easy to read.
                      
                      Document Context:
                      {doc_context}
                      
                      Always produce Markdown output.
                      
                      """)

              .defaultAdvisors(new SimpleLoggerAdvisor(),MessageChatMemoryAdvisor.builder(chatMemory).build())
              .build();
    }
    @Bean
    public OpenAPI openAPI() {
        String securitySchemeName = "bearerAuth";

        return new OpenAPI()
                .info(
                        new Info()
                                .title("Brain-wrought - All your documentation solution")
                                .description("REST API for Brain-wrought: Multi-format document ingestion, vector embeddings with PostgreSQL pgvector, and hybrid conversational Q&A with OpenAI")
                                .version("1.0.0")
                                .contact(new Contact()
                                        .name("Substring Technologies")
                                        .email("support@substringtechnolgoies.com")
                                        .url("https://substringtechnologies.com"))

                ).components(new Components()
                        .addSecuritySchemes(
                                securitySchemeName,
                                new SecurityScheme()
                                        .name(securitySchemeName)
                                        .type(SecurityScheme.Type.HTTP)
                                        .scheme("bearer")
                                        .bearerFormat("JWT")
                        ))

                .addSecurityItem(
                        new SecurityRequirement()
                                .addList(securitySchemeName)
                );

    }
    @Bean
    public ModelMapper modelMapper() {return new ModelMapper();
    }

}