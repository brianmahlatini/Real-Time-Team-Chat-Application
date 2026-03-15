import mongoose, { Schema, type InferSchemaType } from "mongoose";

const NotificationSchema = new Schema(
  {
    userId: { type: String, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", index: true },
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", index: true },
    messageId: { type: Schema.Types.ObjectId, ref: "Message" },
    readAt: { type: Date },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, createdAt: -1 });

export type Notification = InferSchemaType<typeof NotificationSchema>;

export default mongoose.models.Notification ||
  mongoose.model("Notification", NotificationSchema);
