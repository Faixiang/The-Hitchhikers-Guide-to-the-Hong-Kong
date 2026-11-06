# 保留 Room / 序列化相关泛型签名
-keep class hk.wanyou.guide.core.data.** { *; }
-keepclassmembers class * extends androidx.room.RoomDatabase { <init>(); }
