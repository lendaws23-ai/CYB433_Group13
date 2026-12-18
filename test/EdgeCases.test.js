const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ProductAuthenticity - Hand-over Rules and Edge Cases", function () {
    let tracker;
    let admin, manufacturer, other, retailer1, retailer2, customer1, customer2;

    beforeEach(async function () {
        [admin, manufacturer, other, retailer1, retailer2, customer1, customer2] = await ethers.getSigners();
        const ProductAuthenticity = await ethers.getContractFactory("contracts/ProductAuthenticity_Optimized.sol:ProductAuthenticity", admin);
        tracker = await ProductAuthenticity.deploy();
        await tracker.waitForDeployment();

        await tracker.connect(admin).addManufacturer(manufacturer.address);
        await tracker.connect(admin).addRetailer(retailer1.address);
        await tracker.connect(admin).addRetailer(retailer2.address);

        await tracker.connect(manufacturer).registerProduct("SN200", "QmCid200");
    });

    async function productId() {
        return tracker.getProductId(manufacturer.address, "SN200");
    }

    it("Should reject a transfer from the manufacturer to a customer", async function () {
        const id = await productId();
        await expect(tracker.connect(manufacturer).initiateTransfer(id, customer1.address))
            .to.be.revertedWithCustomError(tracker, "InvalidReceiver");
    });

    it("Should reject a transfer to the admin address", async function () {
        const id = await productId();
        await expect(tracker.connect(manufacturer).initiateTransfer(id, admin.address))
            .to.be.revertedWithCustomError(tracker, "InvalidReceiver");
    });

    it("Should reject acceptance by an address that is not the pending receiver", async function () {
        const id = await productId();
        await tracker.connect(manufacturer).initiateTransfer(id, retailer1.address);
        await expect(tracker.connect(retailer2).acceptTransfer(id))
            .to.be.revertedWithCustomError(tracker, "NotPendingReceiver");
    });

    it("Should reject acceptance if the receiver role was removed after initiation", async function () {
        const id = await productId();
        await tracker.connect(manufacturer).initiateTransfer(id, retailer1.address);
        await tracker.connect(admin).removeRetailer(retailer1.address);
        await expect(tracker.connect(retailer1).acceptTransfer(id))
            .to.be.revertedWithCustomError(tracker, "InvalidReceiver");
    });

    it("Should freeze the products of a manufacturer that was removed", async function () {
        const id = await productId();
        await tracker.connect(admin).removeManufacturer(manufacturer.address);
        await expect(tracker.connect(manufacturer).initiateTransfer(id, retailer1.address))
            .to.be.revertedWithCustomError(tracker, "ManufacturerNotApproved");
    });

    it("Should block transfers of a revoked product", async function () {
        const id = await productId();
        await tracker.connect(manufacturer).revokeProduct(id);
        await expect(tracker.connect(manufacturer).initiateTransfer(id, retailer1.address))
            .to.be.revertedWithCustomError(tracker, "ProductIsRevoked");
        await expect(tracker.connect(manufacturer).revokeProduct(id))
            .to.be.revertedWithCustomError(tracker, "AlreadyRevoked");
    });

    it("Should not let another manufacturer revoke a product", async function () {
        const id = await productId();
        await tracker.connect(admin).addManufacturer(other.address);
        await expect(tracker.connect(other).revokeProduct(id))
            .to.be.revertedWithCustomError(tracker, "NotProductManufacturer");
    });

    it("Should reject a second pending transfer and a transfer to self", async function () {
        const id = await productId();
        await tracker.connect(manufacturer).initiateTransfer(id, retailer1.address);
        await expect(tracker.connect(manufacturer).initiateTransfer(id, retailer2.address))
            .to.be.revertedWithCustomError(tracker, "TransferAlreadyPending");
        await tracker.connect(manufacturer).cancelTransfer(id);
        await expect(tracker.connect(manufacturer).initiateTransfer(id, manufacturer.address))
            .to.be.revertedWithCustomError(tracker, "CannotTransferToSelf");
    });

    it("Should emit events for registration, hand-over and stolen report", async function () {
        const id = await productId();
        await expect(tracker.connect(manufacturer).initiateTransfer(id, retailer1.address))
            .to.emit(tracker, "TransferInitiated").withArgs(id, manufacturer.address, retailer1.address);
        await expect(tracker.connect(retailer1).acceptTransfer(id))
            .to.emit(tracker, "TransferAccepted").withArgs(id, manufacturer.address, retailer1.address, 2n);
        await expect(tracker.connect(retailer1).reportStolen(id))
            .to.emit(tracker, "ProductReportedStolen").withArgs(id, retailer1.address);
    });

    it("Should reject a second stolen report and an unknown product", async function () {
        const id = await productId();
        await tracker.connect(manufacturer).reportStolen(id);
        await expect(tracker.connect(manufacturer).reportStolen(id))
            .to.be.revertedWithCustomError(tracker, "AlreadyStolen");
        await expect(tracker.verifyProduct(ethers.ZeroHash))
            .to.be.revertedWithCustomError(tracker, "ProductNotFound");
    });
});
