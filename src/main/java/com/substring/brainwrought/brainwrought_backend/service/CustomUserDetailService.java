package com.substring.brainwrought.brainwrought_backend.service;

import com.substring.brainwrought.brainwrought_backend.Repository.UserRepository;
import com.substring.brainwrought.brainwrought_backend.entity.User;
import lombok.AllArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.Optional;


@Service
@RequiredArgsConstructor
public class CustomUserDetailService implements UserDetailsService {

    private final UserRepository userRepository;
    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        // this must be the own implementation
        Optional<User> user = userRepository.findByUsername(username);
        return new CustomUserDetail(user.orElseThrow(() -> new UsernameNotFoundException("Username not found")));

    }
}
