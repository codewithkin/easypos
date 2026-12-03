import { useState } from "react";
import { View, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { BackButton } from "@/components/back-button";
import { useAuthStore } from "@/store/auth";
import { ApiError } from "@/lib/api";
import { toast } from "@/lib/toast";

export default function ChangePasswordScreen() {
    const insets = useSafeAreaInsets();
    const changePassword = useAuthStore((s) => s.changePassword);
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [confirm, setConfirm] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleSave() {
        setError(null);
        if (!current || !next) return setError("Fill in your current and new password.");
        if (next.length < 6) return setError("Your new password must be at least 6 characters.");
        if (next !== confirm) return setError("The new passwords don't match.");
        if (next === current) return setError("Choose a password different from your current one.");

        setSaving(true);
        try {
            await changePassword(current, next);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            toast.success("Password changed", "You've been signed out on your other devices.");
            router.back();
        } catch (err) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <View className="flex-1" style={{ paddingTop: insets.top }}>
                <View className="flex-row items-center px-4 h-14 border-b border-border bg-card">
                    <BackButton />
                    <Text className="text-foreground font-semibold text-lg flex-1">Change Password</Text>
                </View>

                <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
                    <View className="gap-1.5">
                        <Label className="text-foreground">Current password</Label>
                        <Input value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" className="h-12" placeholder="Your current or temporary password" />
                    </View>
                    <View className="gap-1.5">
                        <Label className="text-foreground">New password</Label>
                        <Input value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" className="h-12" placeholder="At least 6 characters" />
                    </View>
                    <View className="gap-1.5">
                        <Label className="text-foreground">Confirm new password</Label>
                        <Input value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" className="h-12" returnKeyType="go" onSubmitEditing={handleSave} />
                    </View>

                    {error && (
                        <View className="rounded-xl border border-destructive/20 bg-destructive/10 p-3">
                            <Text className="text-sm text-destructive">{error}</Text>
                        </View>
                    )}

                    <Button onPress={handleSave} disabled={saving} className="h-12 mt-2">
                        <Text className="text-primary-foreground font-semibold text-base">
                            {saving ? "Saving…" : "Change Password"}
                        </Text>
                    </Button>
                </ScrollView>
            </View>
        </KeyboardAvoidingView>
    );
}
