"use client";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Textarea } from "@/components/ui/textarea";
import { Check, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { haptic } from "@/lib/fluid-motion";
import { cn } from "@/lib/utils";
import { useDebouncedCallback } from "@/hooks/use-debounced-value";
import { apiFetch, describeApiError } from "@/lib/api-client";

const suggestions = [
  "History Story",
  "Kids Story",
  "Movie Story",
  "AI Innovation",
  "Space Mystery",
  "Horror Story",
  "Mythological Tales",
  "Tech Breakthrough",
  "True Crime Story",
  "Fantasy Adventure",
  "Science Experiment",
  "Motivational Story",
];

const chip = "press h-9 rounded-md border px-3 text-sm font-normal";

function Topic({ onHandleInputChange, currentTopic = "" }) {
  const [selectTopic, setSelectedTopic] = useState(currentTopic);
  const [selectedScriptIndex, setSelectedScriptIndex] = useState(null);
  const [customTopic, setCustomTopic] = useState("");
  const [scripts, setScripts] = useState([]);
  const [loading, setLoading] = useState(false);

  const { addToast } = useToast();

  // Only one script request is in flight at a time; starting a new one drops the
  // previous response instead of letting it land out of order.
  const controllerRef = useRef(null);
  useEffect(() => () => controllerRef.current?.abort(), []);

  // The parent holds the topic for the whole form; there is no reason to
  // re-render the page on every keystroke in the textarea.
  const [pushTopic] = useDebouncedCallback(
    (value) => onHandleInputChange("topic", value),
    250,
  );

  const GenerateScript = async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setSelectedScriptIndex(null);
    setScripts([]); // Clear previous scripts

    try {
      const topic = customTopic || selectTopic;

      if (!topic.trim()) {
        setLoading(false);
        return;
      }
      const result = await apiFetch("/api/generate-script", {
        method: "POST",
        body: { topic },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setScripts(result?.scripts || []);
    } catch (error) {
      if (error?.name === "AbortError" || controller.signal.aborted) return;
      console.error("GenerateScript error:", error?.code || error?.message);

      addToast(
        describeApiError(error, "The script failed to generate"),
        "error",
      );
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleSuggestionClick = useCallback(
    (suggestion) => {
      haptic(6);
      setSelectedTopic(suggestion);
      setCustomTopic("");
      onHandleInputChange("topic", suggestion);
    },
    [onHandleInputChange],
  );

  const handleCustomTopicChange = useCallback(
    (value) => {
      setCustomTopic(value);
      setSelectedTopic("");
      pushTopic(value);
    },
    [pushTopic],
  );

  const handleScriptSelect = useCallback(
    (index) => {
      haptic(8);
      setSelectedScriptIndex(index);
      // Pass the selected script to parent component
      onHandleInputChange("script", scripts[index].content);
    },
    [onHandleInputChange, scripts],
  );

  const activeTopic = customTopic.trim() || selectTopic;

  // Word counts are a property of the drafts, not of the render
  const draftMeta = useMemo(
    () => scripts.map((item) => item.content.trim().split(/\s+/).length),
    [scripts],
  );

  return (
    <div className="space-y-8">
      {/* Project Title Section */}
      <div className="space-y-2">
        <label htmlFor="video-title" className="block text-sm text-foreground">
          Title
        </label>
        <Input
          id="video-title"
          placeholder="Why Roman roads still hold"
          onChange={(event) =>
            onHandleInputChange("title", event?.target.value)
          }
        />
      </div>

      {/* Video Topic Section */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm text-foreground">Topic</h3>
          <p className="mt-1 text-sm leading-5 text-text-secondary">
            Pick a starting point or describe the idea yourself
          </p>
        </div>

        <Tabs defaultValue="suggestion" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="suggestion">Suggestions</TabsTrigger>
            <TabsTrigger value="your_topic">Your topic</TabsTrigger>
          </TabsList>

          <TabsContent value="suggestion" className="mt-4">
            <div className="flex flex-wrap gap-2">
              {suggestions.map((suggestion) => {
                const isSelected = suggestion === selectTopic;
                return (
                  <button
                    type="button"
                    key={suggestion}
                    onClick={() => handleSuggestionClick(suggestion)}
                    aria-pressed={isSelected}
                    className={cn(
                      chip,
                      isSelected
                        ? "border-primary bg-accent-soft text-foreground"
                        : "border-border bg-surface text-text-secondary hover:border-border-strong hover:text-foreground",
                    )}
                  >
                    {suggestion}
                  </button>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="your_topic" className="mt-4">
            <Textarea
              placeholder="A 30-second retelling of how the Appian Way was built"
              value={customTopic}
              onChange={(event) => handleCustomTopicChange(event.target.value)}
              className="min-h-[104px] text-sm"
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Generate Script Button */}
      <Button
        className="w-full"
        disabled={loading || !activeTopic}
        onClick={GenerateScript}
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
        ) : null}
        {loading ? "Writing drafts" : "Generate scripts"}
      </Button>

      {/* Script Selection */}
      {scripts.length > 0 && (
        <div className="motion-enter space-y-4">
          <div>
            <h3 className="text-sm text-foreground">Pick a draft</h3>
            <p className="mt-1 text-sm leading-5 text-text-secondary">
              Both run about thirty seconds. The one you keep becomes the video.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {scripts.map((item, index) => {
              const isSelected = selectedScriptIndex === index;
              const words = draftMeta[index];
              return (
                <button
                  type="button"
                  key={index}
                  onClick={() => handleScriptSelect(index)}
                  aria-pressed={isSelected}
                  className={cn(
                    "press-wide rounded-lg border p-4 text-start",
                    isSelected
                      ? "border-primary bg-accent-soft"
                      : "border-border bg-surface hover:bg-surface-raised",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs tabular text-text-muted">
                      Draft {index + 1} · {words} words
                    </span>
                    {isSelected ? (
                      <span className="pop-in inline-flex items-center gap-1.5 text-xs text-primary">
                        <Check className="size-3.5" strokeWidth={1.5} />
                        Kept
                      </span>
                    ) : null}
                  </div>

                  {/* Script Content */}
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-foreground">
                    {item.content}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// Memoized: the parent re-renders whenever any field in the form changes, and
// nothing here depends on the fields this component does not own.
export default React.memo(Topic);
