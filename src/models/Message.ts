import mongoose, { Schema, type InferSchemaType } from "mongoose";

const AttachmentSchema = new Schema(
  {
    url: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { _id: false }
);

const ReactionSchema = new Schema(
  {
    emoji: { type: String, required: true },
    userIds: { type: [String], default: [] },
  },
  { _id: false }
);

const MessageSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", index: true },
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", index: true },
    threadId: { type: Schema.Types.ObjectId, ref: "Thread", index: true },
    parentMessageId: { type: Schema.Types.ObjectId, ref: "Message", index: true },
    userId: { type: String, index: true },
    displayName: { type: String },
    body: { type: String, required: true },
    attachments: { type: [AttachmentSchema], default: [] },
    reactions: { type: [ReactionSchema], default: [] },
    editedAt: { type: Date },
  },
  { timestamps: true }
);

MessageSchema.index({ workspaceId: 1, channelId: 1, createdAt: -1 });
MessageSchema.index({ workspaceId: 1, body: "text" });

export type Message = InferSchemaType<typeof MessageSchema>;

export default mongoose.models.Message || mongoose.model("Message", MessageSchema);
