import type { HttpPost, MediaInboxSettings, MediaItem, TranscriptCue } from "../types";

interface DeepgramUtterance {
  start?: number;
  end?: number;
  transcript?: string;
  speaker?: number;
}

interface DeepgramSentence {
  start?: number;
  end?: number;
  text?: string;
}

interface DeepgramResponse {
  err_code?: string;
  err_msg?: string;
  results?: {
    utterances?: DeepgramUtterance[];
    channels?: Array<{
      alternatives?: Array<{
        transcript?: string;
        paragraphs?: {
          paragraphs?: Array<{ sentences?: DeepgramSentence[] }>;
        };
      }>;
    }>;
  };
}

export async function transcribeRemoteAudio(
  media: MediaItem,
  settings: MediaInboxSettings,
  httpPost: HttpPost
): Promise<TranscriptCue[] | undefined> {
  const audioUrl = media.audioUrl?.trim();
  const apiKey = settings.deepgramApiKey.trim();
  if (!audioUrl || !apiKey) return undefined;

  const query = new URLSearchParams({
    model: settings.deepgramModel.trim() || "nova-3",
    language: settings.transcriptionLanguage.trim() || "zh",
    smart_format: "true",
    punctuate: "true",
    utterances: "true",
    paragraphs: "true",
    diarize: "true"
  });
  const response = await httpPost<DeepgramResponse>(
    `https://api.deepgram.com/v1/listen?${query.toString()}`,
    JSON.stringify({ url: audioUrl }),
    {
      Authorization: `Token ${apiKey}`,
      "Content-Type": "application/json"
    }
  );
  const payload = response.json;
  if (response.status >= 400 || payload?.err_code || payload?.err_msg) {
    throw new Error(payload?.err_msg || payload?.err_code || `Deepgram HTTP ${response.status}`);
  }

  const utterances = payload?.results?.utterances?.filter((item) => item.transcript?.trim()) || [];
  if (utterances.length) {
    const speakers = new Set(utterances.map((item) => item.speaker).filter((speaker) => speaker !== undefined));
    const showSpeaker = speakers.size > 1;
    return utterances.map((item) => ({
      start: Math.max(0, Number(item.start || 0)),
      end: item.end === undefined ? undefined : Math.max(0, Number(item.end)),
      text: `${showSpeaker && item.speaker !== undefined ? `说话人 ${item.speaker + 1}：` : ""}${item.transcript!.trim()}`
    }));
  }

  const paragraphs = payload?.results?.channels?.[0]?.alternatives?.[0]?.paragraphs?.paragraphs || [];
  const sentences = paragraphs.flatMap((paragraph) => paragraph.sentences || []).filter((item) => item.text?.trim());
  if (sentences.length) {
    return sentences.map((item) => ({
      start: Math.max(0, Number(item.start || 0)),
      end: item.end === undefined ? undefined : Math.max(0, Number(item.end)),
      text: item.text!.trim()
    }));
  }

  const transcript = payload?.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim();
  return transcript ? [{ start: 0, text: transcript }] : undefined;
}
