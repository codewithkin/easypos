import { useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { View, KeyboardAvoidingView, Platform, Pressable, TextInput } from "react-native";
import { Link } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth";
import { ApiError } from "@/lib/api";
import * as Haptics from "expo-haptics";

export default function LoginScreen() {
    const insets = useSafeAreaInsets();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
    const login = useAuthStore((s) => s.login);
    const isLoading = useAuthStore((s) => s.isLoading);

    async function handleLogin() {
        if (isLoading) return;
        setError(null);
        if (!email.trim() || !password) {
            setError("Enter your email and password.");
            return;
        }
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
            setError("That doesn't look like an email address.");
            return;
        }

        try {
            await login(email, password);
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (err) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            if (err instanceof ApiError) {
                setError(err.status === 0 ? "No internet connection. Signing in needs internet the first time." : err.message);
                if (err.status === 401) setPassword("");
            } else {
                setError("Something went wrong. Please try again.");
            }
        }
    }

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            className="flex-1 bg-background"
            style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
        >
            <View className="flex-1 justify-center px-6">
                {/* Brand */}
                <View className="items-center mb-10">
                    <View className="w-16 h-16 rounded-2xl bg-primary items-center justify-center mb-4">
                        <Text className="text-primary-foreground text-2xl font-bold">EP</Text>
                    </View>
                    <Text className="text-3xl font-bold text-foreground tracking-tight">EasyPOS</Text>
                    <Text className="text-muted-foreground text-sm mt-1">
                        Simple, fast, reliable point of sale
                    </Text>
                </View>

                {/* Form */}
                <View className="gap-4">
                    <View className="gap-1.5">
                        <Label nativeID="email" className="text-foreground">Email</Label>
                        <Input
                            placeholder="you@business.com"
                            value={email}
                            onChangeText={(v) => {
                                setEmail(v);
                                setError(null);
                            }}
                            autoCapitalize="none"
                            autoCorrect={false}
                            keyboardType="email-address"
                            autoComplete="email"
                            textContentType="username"
                            returnKeyType="next"
                            onSubmitEditing={() => passwordRef.current?.focus()}
                            submitBehavior="submit"
                            aria-labelledby="email"
                            className="h-12"
                        />
                    </View>

                    <View className="gap-1.5">
                        <Label nativeID="password" className="text-foreground">Password</Label>
                        <View className="relative justify-center">
                            <Input
                                ref={passwordRef}
                                placeholder="••••••••"
                                value={password}
                                onChangeText={(v) => {
                                    setPassword(v);
                                    setError(null);
                                }}
                                secureTextEntry={!showPassword}
                                autoComplete="password"
                                textContentType="password"
                                autoCapitalize="none"
                                autoCorrect={false}
                                returnKeyType="go"
                                onSubmitEditing={handleLogin}
                                aria-labelledby="password"
                                className="h-12 pr-12"
                            />
                            <Pressable
                                onPress={() => setShowPassword((v) => !v)}
                                hitSlop={10}
                                className="absolute right-3"
                                accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                            >
                                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#5C6277" />
                            </Pressable>
                        </View>
                    </View>

                    {error && (
                        <View className="flex-row items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3">
                            <Ionicons name="alert-circle-outline" size={18} color="#EF4444" />
                            <Text className="flex-1 text-sm text-destructive">{error}</Text>
                        </View>
                    )}

                    <Link href="/(auth)/forgot-password" asChild>
                        <Button variant="ghost" size="sm" className="self-end">
                            <Text className="text-muted-foreground text-sm">Forgot password?</Text>
                        </Button>
                    </Link>

                    <Button
                        onPress={handleLogin}
                        disabled={isLoading}
                        className="h-12 mt-2"
                    >
                        <Text className="text-primary-foreground font-semibold text-base">
                            {isLoading ? "Signing in..." : "Sign In"}
                        </Text>
                    </Button>
                </View>

                {/* Footer */}
                <View className="flex-row items-center justify-center mt-8 gap-1">
                    <Text className="text-muted-foreground text-sm">Don't have an account?</Text>
                    <Link href="/(auth)/register" asChild>
                        <Button variant="ghost" size="sm" className="px-1">
                            <Text className="text-primary font-semibold text-sm">Create one</Text>
                        </Button>
                    </Link>
                </View>

                <Text className="text-center text-xs text-muted-foreground mt-4">
                    First sign-in requires an internet connection.
                </Text>
            </View>
        </KeyboardAvoidingView>
    );
}
