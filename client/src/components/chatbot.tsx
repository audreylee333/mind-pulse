import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { ChatMessage } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Send,
  X,
  Mic,
  MicOff,
  Loader2,
  Trash2,
  HeartHandshake,
} from "lucide-react";

export function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const { data: messages = [] } = useQuery<ChatMessage[]>({
    queryKey: ["/api/chat"],
    refetchInterval: isOpen ? 5000 : false,
  });

  const sendMutation = useMutation({
    mutationFn: async (message: string) => {
      const res = await apiRequest("POST", "/api/chat", { message });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/chat"] });
      if (data.moodUpdated) {
        queryClient.invalidateQueries({ queryKey: ["/api/mood-entries"] });
        queryClient.invalidateQueries({ queryKey: ["/api/nudges"] });
      }
    },
  });

  const clearMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", "/api/chat");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chat"] });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || sendMutation.isPending) return;
    setInput("");
    sendMutation.mutate(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(chunksRef.current, { type: "audio/webm" });
        stream.getTracks().forEach((track) => track.stop());
        setIsTranscribing(true);

        try {
          const formData = new FormData();
          formData.append("audio", audioBlob, "recording.webm");

          const res = await fetch("/api/chat/transcribe", {
            method: "POST",
            body: formData,
          });

          if (res.ok) {
            const data = await res.json();
            if (data.text) {
              setInput((prev) => prev + (prev ? " " : "") + data.text);
            }
          }
        } catch {
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch {
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
        <div className="bg-popover border rounded-md shadow-md px-4 py-3 max-w-[260px]" data-testid="chat-prompt-bubble">
          <p className="text-sm leading-relaxed">Any thoughts to share today on how you're feeling?</p>
          <p className="text-xs text-muted-foreground mt-1">I'm here whenever you're ready to talk.</p>
        </div>
        <Button
          size="lg"
          className="rounded-full shadow-lg px-5"
          onClick={() => setIsOpen(true)}
          data-testid="button-open-chat"
        >
          <HeartHandshake className="w-5 h-5 mr-2" />
          Talk to me
        </Button>
      </div>
    );
  }

  return (
    <Card className="fixed bottom-6 right-6 w-[400px] h-[560px] flex flex-col z-50 shadow-lg overflow-hidden" data-testid="chatbot-panel">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b bg-primary text-primary-foreground rounded-t-md">
        <div className="flex items-center gap-2">
          <HeartHandshake className="w-4 h-4" />
          <div>
            <span className="font-medium text-sm">Your Wellness Companion</span>
            <p className="text-[10px] opacity-80">A safe space to share how you're feeling</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            className="text-primary-foreground no-default-hover-elevate"
            onClick={() => clearMutation.mutate()}
            disabled={clearMutation.isPending || messages.length === 0}
            data-testid="button-clear-chat"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="text-primary-foreground no-default-hover-elevate"
            onClick={() => setIsOpen(false)}
            data-testid="button-close-chat"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3" data-testid="chat-messages">
        {messages.length === 0 && !sendMutation.isPending && (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <HeartHandshake className="w-10 h-10 text-primary mb-4" />
            <p className="text-base font-medium mb-2">This is your space</p>
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              Think of me as someone who's here to listen — no judgment, just genuine care for how you're doing.
            </p>
            <div className="space-y-2 w-full">
              <button
                className="w-full text-left text-sm px-3 py-2 rounded-md bg-accent hover-elevate transition-colors"
                onClick={() => { setInput("I've been feeling a bit off lately"); textareaRef.current?.focus(); }}
                data-testid="button-prompt-off"
              >
                "I've been feeling a bit off lately"
              </button>
              <button
                className="w-full text-left text-sm px-3 py-2 rounded-md bg-accent hover-elevate transition-colors"
                onClick={() => { setInput("Today was actually a good day"); textareaRef.current?.focus(); }}
                data-testid="button-prompt-good"
              >
                "Today was actually a good day"
              </button>
              <button
                className="w-full text-left text-sm px-3 py-2 rounded-md bg-accent hover-elevate transition-colors"
                onClick={() => { setInput("I'm not sure how I'm feeling"); textareaRef.current?.focus(); }}
                data-testid="button-prompt-unsure"
              >
                "I'm not sure how I'm feeling"
              </button>
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            data-testid={`chat-message-${msg.role}-${msg.id}`}
          >
            <div
              className={`max-w-[85%] rounded-md px-3 py-2 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-accent"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {sendMutation.isPending && (
          <div className="flex justify-start">
            <div className="bg-accent rounded-md px-3 py-2 text-sm flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span className="text-muted-foreground">Listening...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="border-t p-3">
        <div className="flex items-end gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Share what's on your mind..."
            className="resize-none text-sm min-h-[40px] max-h-[100px]"
            rows={1}
            disabled={sendMutation.isPending || isTranscribing}
            data-testid="input-chat-message"
          />
          <div className="flex flex-col gap-1">
            <Button
              size="icon"
              variant={isRecording ? "destructive" : "outline"}
              onClick={isRecording ? stopRecording : startRecording}
              disabled={sendMutation.isPending || isTranscribing}
              data-testid="button-voice-record"
            >
              {isTranscribing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isRecording ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </Button>
            <Button
              size="icon"
              onClick={handleSend}
              disabled={!input.trim() || sendMutation.isPending}
              data-testid="button-send-chat"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
