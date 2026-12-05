package com.noor.backend.library;

import jakarta.persistence.*;

// A whole project: parts, yarn, gauge, the generated pattern and row-counter progress (in data)
@Entity
@Table(name = "saved_designs", indexes = {
        @Index(name = "idx_designs_owner_updated", columnList = "owner_id, updated_at"),
        @Index(name = "idx_designs_owner_title", columnList = "owner_id, title_key")})
public class SavedDesign extends LibraryItem {

    @Column(nullable = false, length = 2000)
    private String description = "";

    @Column(nullable = false, length = 600)
    private String tags = ""; // ",bear,gift," so one tag can be matched with LIKE '%,bear,%'

    @Column(nullable = false)
    private int partCount;

    @Column(nullable = false)
    private double finishedHeight; // inches

    @Column(length = 20)
    private String yarnWeight;     // "medium", "superBulky"... (null with your own gauge)

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getTags() { return tags; }
    public void setTags(String tags) { this.tags = tags; }
    public int getPartCount() { return partCount; }
    public void setPartCount(int partCount) { this.partCount = partCount; }
    public double getFinishedHeight() { return finishedHeight; }
    public void setFinishedHeight(double finishedHeight) { this.finishedHeight = finishedHeight; }
    public String getYarnWeight() { return yarnWeight; }
    public void setYarnWeight(String yarnWeight) { this.yarnWeight = yarnWeight; }
}
