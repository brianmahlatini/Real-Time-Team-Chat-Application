import mongoose, { Schema, type InferSchemaType } from "mongoose";

const ThreadSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", index: true },
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", index: true },
    parentMessageId: { type: Schema.Types.ObjectId, ref: "Message", index: true },
    replyCount: { type: Number, default: 0 },
    lastMessageAt: { type: Date },
  },
  { timestamps: true }
);

export type Thread = InferSchemaType<typeof ThreadSchema>;

export default mongoose.models.Thread || mongoose.model("Thread", ThreadSchema);
