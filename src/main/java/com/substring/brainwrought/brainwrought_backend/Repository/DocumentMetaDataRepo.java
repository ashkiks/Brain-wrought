package com.substring.brainwrought.brainwrought_backend.Repository;

import com.substring.brainwrought.brainwrought_backend.entity.DocumentMetaData;
import com.substring.brainwrought.brainwrought_backend.entity.Documentstatus;
import com.substring.brainwrought.brainwrought_backend.entity.User;
import org.springframework.ai.document.DocumentMetadata;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DocumentMetaDataRepo extends JpaRepository<DocumentMetaData, UUID> {
    List<DocumentMetaData> findByStatus(Documentstatus status);

    @Query("SELECT d FROM DocumentMetaData d ORDER BY d.created_at DESC")
    List<DocumentMetaData> findAllByOrderByCreated_atDesc();

    @Query("SELECT d FROM DocumentMetaData d WHERE d.user = :user ORDER BY d.created_at DESC")
    List<DocumentMetaData> findByUserOrderByCreated_atDesc(@Param("user") User user);

    Optional<DocumentMetaData> findByIdAndUser(UUID id, User user);
}