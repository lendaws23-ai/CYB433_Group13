const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("ProductAuthenticity - Transfer and Status Management", function () {
    let tracker;
    let admin, manufacturer, retailer1, retailer2, customer1, customer2;

    beforeEach(async function () {
        [admin, manufacturer, retailer1, retailer2, customer1, customer2] = await ethers.getSigners();
        const ProductAuthenticity = await ethers.getContractFactory("contracts/ProductAuthenticity_Optimized.sol:ProductAuthenticity", admin);
        tracker = await ProductAuthenticity.deploy();
        await tracker.waitForDeployment();

        await tracker.connect(admin).addManufacturer(manufacturer.address);
        await tracker.connect(admin).addRetailer(retailer1.address);
        await tracker.connect(admin).addRetailer(retailer2.address);
    });

    it("Product Transfer and Ownership", async function () {
        await tracker.connect(manufacturer).registerProduct("SN101", "QmCid101");
        const id = await tracker.getProductId(manufacturer.address, "SN101");

        await tracker.connect(manufacturer).initiateTransfer(id, retailer1.address);
        let product = await tracker.verifyProduct(id);
        expect(product.currentHolder).to.equal(manufacturer.address);
        expect(product.status).to.equal(1n);

        await tracker.connect(retailer1).acceptTransfer(id);
        product = await tracker.verifyProduct(id);
        expect(product.currentHolder).to.equal(retailer1.address);
        expect(product.status).to.equal(2n);

        await tracker.connect(retailer1).initiateTransfer(id, retailer2.address);
        product = await tracker.verifyProduct(id);
        expect(product.currentHolder).to.equal(retailer1.address);

        await tracker.connect(retailer2).acceptTransfer(id);
        product = await tracker.verifyProduct(id);
        expect(product.currentHolder).to.equal(retailer2.address);
        expect(product.status).to.equal(2n);

        await tracker.connect(retailer2).initiateTransfer(id, customer1.address);
        product = await tracker.verifyProduct(id);
        expect(product.currentHolder).to.equal(retailer2.address);

        await tracker.connect(customer1).acceptTransfer(id);
        product = await tracker.verifyProduct(id);
        expect(product.currentHolder).to.equal(customer1.address);
        expect(product.status).to.equal(3n);

        await tracker.connect(customer1).initiateTransfer(id, customer2.address);
        product = await tracker.verifyProduct(id);
        expect(product.currentHolder).to.equal(customer1.address);

        await tracker.connect(customer2).acceptTransfer(id);
        product = await tracker.verifyProduct(id);
        expect(product.currentHolder).to.equal(customer2.address);
        expect(product.status).to.equal(3n);
    });

    it("Transfer Expiration and Cancellation", async function () {
        await tracker.connect(manufacturer).registerProduct("SN102", "QmCid102");
        const id = await tracker.getProductId(manufacturer.address, "SN102");

        await tracker.connect(manufacturer).initiateTransfer(id, retailer1.address);

        await time.increase(7 * 24 * 60 * 60 + 1);

        await expect(tracker.connect(retailer1).acceptTransfer(id))
            .to.be.revertedWithCustomError(tracker, "TransferExpired");

        await tracker.connect(manufacturer).cancelTransfer(id);
        const product = await tracker.verifyProduct(id);
        expect(product.pendingReceiver).to.equal(ethers.ZeroAddress);
    });

    it("Stolen Product", async function () {
        await tracker.connect(manufacturer).registerProduct("SN103", "QmCid103");
        const id = await tracker.getProductId(manufacturer.address, "SN103");

        await expect(tracker.connect(customer1).reportStolen(id))
            .to.be.revertedWithCustomError(tracker, "NotCurrentHolder");

        await tracker.connect(manufacturer).reportStolen(id);
        const product = await tracker.verifyProduct(id);
        expect(product.stolen).to.equal(true);

        await expect(tracker.connect(manufacturer).initiateTransfer(id, retailer1.address))
            .to.be.revertedWithCustomError(tracker, "ProductIsStolen");
    });

    it("Revoke Manufactured Product", async function () {
        await tracker.connect(manufacturer).registerProduct("SN104", "QmCid104");
        const id = await tracker.getProductId(manufacturer.address, "SN104");

        await tracker.connect(manufacturer).revokeProduct(id);
        const product = await tracker.verifyProduct(id);
        expect(product.status).to.equal(4n);
    });

    it("Revoke Product With Retailer", async function () {
        await tracker.connect(manufacturer).registerProduct("SN105", "QmCid105");
        const id = await tracker.getProductId(manufacturer.address, "SN105");

        await tracker.connect(manufacturer).initiateTransfer(id, retailer1.address);
        await tracker.connect(retailer1).acceptTransfer(id);

        await tracker.connect(manufacturer).revokeProduct(id);
        const product = await tracker.verifyProduct(id);
        expect(product.status).to.equal(4n);
    });

    it("Revoke Sold Product", async function () {
        await tracker.connect(manufacturer).registerProduct("SN106", "QmCid106");
        const id = await tracker.getProductId(manufacturer.address, "SN106");

        await tracker.connect(manufacturer).initiateTransfer(id, retailer1.address);
        await tracker.connect(retailer1).acceptTransfer(id);

        await tracker.connect(retailer1).initiateTransfer(id, customer1.address);
        await tracker.connect(customer1).acceptTransfer(id);

        await tracker.connect(manufacturer).revokeProduct(id);
        const product = await tracker.verifyProduct(id);
        expect(product.status).to.equal(4n);
    });
});
