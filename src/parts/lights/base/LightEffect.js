class LightEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader);

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'load',
                storeOp: 'store',
            }
            ],
            depthStencilAttachment: {
                view: undefined,
                depthReadOnly: true,
                stencilReadOnly: true,
            },
        };
    }
    set targetView(view){
        this.renderDescriptor.colorAttachments[0].view = view;
    }

    set stencilView(view){
        this.renderDescriptor.depthStencilAttachment.view = view;
    }

    setup(deferred0, deferred1, deferred2, deferredDepth){
        const device = this._engine.device;

        // console.log("Light setup with deferred targets", deferred0, deferred1, deferred2, deferredDepth);
        
        const linearSampler = device.createSampler({
            magFilter: 'linear',
            minFilter: 'linear',
            mipmapFilter: 'linear',
        });
        this.bindTextureView(0, deferred0.view)
        this.bindTextureSampler(1, linearSampler);

        this.bindTextureView(2, deferred1.view)
        this.bindTextureSampler(3, linearSampler);

        this.bindTextureView(4, deferred2.view)
        this.bindTextureSampler(5, linearSampler);

        this.bindTextureView(6, deferredDepth.depthView)
        // this.bindTextureSampler(7, linearSampler);

        // console.log('renderDescriptor', this.renderDescriptor);

        this._build();
    }

    setBindGroups(passEncoder){
        passEncoder.setBindGroup(0, this._engine.sceneBindGroup);
        passEncoder.setBindGroup(1, this._bindGroup);
    }

    onRender(engine){
        super.onRender(engine);

        // const colorTexture = engine._context.getCurrentTexture();
        // this.renderDescriptor.colorAttachments[0].view = colorTexture.createView();

        // this.setTexture("deferredTarget0", 0, this.deferredRenderTargets[0]);
        // this.setTexture("deferredTarget1", 1, this.deferredRenderTargets[1]);
        // this.setTexture("deferredTarget2", 2, this.deferredRenderTargets[2]);
        // this.setTexture("deferredTargetD", 3, this.deferredRenderTargets[3]);
    }

    // onResize(engine){
    //     this.deferredRenderTargets[0].texture = this._engine.deferredRenderTargets[0].view
    //     this.deferredRenderTargets[1].texture = this._engine.deferredRenderTargets[1].view
    //     this.deferredRenderTargets[2].texture = this._engine.deferredRenderTargets[2].view
    //     this.deferredRenderTargets[3].texture = this._engine.deferredRenderTargets[3].depthView


    //     this.build();
    // }
}
